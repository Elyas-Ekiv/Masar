import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AgentAttachment, ChatMessage } from '../types.ts'
import {
  ACCEPTED_ATTACHMENT_TYPES,
  fileToAttachment,
  MAX_ATTACHMENTS,
} from '../lib/attachments.ts'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts'
import { IconPaperclip } from './Icons.tsx'
import { AgentCards } from './AgentCards.tsx'
import { MagneticButton } from './MagneticButton.tsx'
import { MicButton } from './MicButton.tsx'

type AssistantRailProps = {
  messages: ChatMessage[]
  pending: boolean
  anthropic: boolean
  onSend: (text: string, attachments?: AgentAttachment[]) => void
}

const SUGGESTIONS = [
  'What’s left on today’s path?',
  'I’m tired — what should I focus on tonight?',
  'Find resources for organic chemistry',
  'How should I study modernism this week?',
]

export function AssistantRail({ messages, pending, anthropic, onSend }: AssistantRailProps) {
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<AgentAttachment[]>([])
  const [attachError, setAttachError] = useState('')
  const [attaching, setAttaching] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const speech = useSpeechRecognition({
    onFinal: (transcript) => setText(transcript),
  })

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages, pending])

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = text.trim()
    if ((!next && attachments.length === 0) || pending || attaching) return
    speech.stop()
    onSend(next, attachments.length ? attachments : undefined)
    setText('')
    setAttachments([])
    setAttachError('')
  }

  async function onPickFiles(files: FileList | null) {
    if (!files?.length) return
    setAttachError('')
    setAttaching(true)
    try {
      const room = MAX_ATTACHMENTS - attachments.length
      if (room <= 0) {
        setAttachError(`Up to ${MAX_ATTACHMENTS} files per message.`)
        return
      }
      const next: AgentAttachment[] = [...attachments]
      const picked = [...files].slice(0, room)
      for (const file of picked) {
        next.push(await fileToAttachment(file))
      }
      setAttachments(next)
      if (files.length > room) {
        setAttachError(`Only ${MAX_ATTACHMENTS} attachments allowed — extra files skipped.`)
      }
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not attach file.')
    } finally {
      setAttaching(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function removeAttachment(index: number) {
    setAttachments((current) => current.filter((_, i) => i !== index))
    setAttachError('')
  }

  const canSend = (Boolean(text.trim()) || attachments.length > 0) && !pending && !attaching

  return (
    <aside className="agent" aria-label="Study assistant">
      <div className="agent-glow" aria-hidden="true" />
      <header className="agent-head">
        <p className="eyebrow">Study assistant</p>
        <h2>Manage the day.</h2>
        <p className="agent-status">
          {anthropic
            ? 'Type, Voice, or attach a screenshot/note — replies show stations, times, and real catalog links.'
            : 'Type, Voice, or attach files. Works without an API key; image reading needs Claude. Generate / Skip / Replan always work too.'}
        </p>
      </header>
      <div className="agent-log">
        {messages.length === 0 && (
          <div className="agent-suggest">
            {SUGGESTIONS.map((item) => (
              <button key={item} type="button" onClick={() => onSend(item)}>{item}</button>
            ))}
          </div>
        )}
        {messages.map((message) => (
          message.role === 'user' ? (
            <div key={message.id} className="bubble is-user">
              {message.attachments && message.attachments.length > 0 && (
                <div className="attach-chips is-sent" aria-label="Attachments">
                  {message.attachments.map((file, index) => (
                    <AttachmentChip key={`${file.name}-${index}`} file={file} />
                  ))}
                </div>
              )}
              {message.text ? <p>{message.text}</p> : null}
            </div>
          ) : (
            <div key={message.id} className="agent-reply">
              {message.text && <p className="bubble is-caption">{message.text}</p>}
              {message.cards && message.cards.length > 0 && (
                <AgentCards cards={message.cards} onAction={onSend} />
              )}
            </div>
          )
        ))}
        {pending && <p className="bubble is-pending">Pulling path data…</p>}
        <div ref={endRef} />
      </div>
      <form className="agent-form" onSubmit={submit}>
        {attachments.length > 0 && (
          <div className="attach-chips" aria-label="Pending attachments">
            {attachments.map((file, index) => (
              <AttachmentChip
                key={`${file.name}-${index}`}
                file={file}
                onRemove={() => removeAttachment(index)}
              />
            ))}
          </div>
        )}
        <label className="sr-only" htmlFor="agent-input">Message assistant</label>
        <textarea
          id="agent-input"
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              submit(event)
            }
          }}
          placeholder={speech.listening ? 'Listening…' : 'Ask anything — or attach a screenshot'}
        />
        <input
          ref={fileRef}
          type="file"
          className="sr-only"
          accept={ACCEPTED_ATTACHMENT_TYPES}
          multiple
          onChange={(event) => void onPickFiles(event.target.files)}
        />
        {(attachError || speech.error) && (
          <p className="mic-error">{attachError || speech.error}</p>
        )}
        <div className="agent-form-actions">
          <button
            type="button"
            className="attach-button"
            disabled={pending || attaching || attachments.length >= MAX_ATTACHMENTS}
            aria-label="Attach file"
            title="Attach image, note, or PDF"
            onClick={() => fileRef.current?.click()}
          >
            <IconPaperclip />
            <span>{attaching ? 'Adding…' : 'Attach'}</span>
          </button>
          <MicButton
            supported={speech.supported}
            listening={speech.listening}
            disabled={pending}
            onClick={speech.toggle}
          />
          <MagneticButton className="btn-primary btn-small" type="submit" disabled={!canSend}>
            Send
          </MagneticButton>
        </div>
      </form>
    </aside>
  )
}

function AttachmentChip({
  file,
  onRemove,
}: {
  file: AgentAttachment
  onRemove?: () => void
}) {
  const isImage = file.mimeType.startsWith('image/') && Boolean(file.dataUrl)
  return (
    <span className={`attach-chip${isImage ? ' has-thumb' : ''}`}>
      {isImage ? (
        <img src={file.dataUrl} alt="" className="attach-thumb" />
      ) : (
        <span className="attach-kind" aria-hidden="true">
          {file.mimeType === 'application/pdf' ? 'PDF' : 'TXT'}
        </span>
      )}
      <span className="attach-name" title={file.name}>{file.name}</span>
      {onRemove && (
        <button type="button" className="attach-remove" aria-label={`Remove ${file.name}`} onClick={onRemove}>
          ×
        </button>
      )}
    </span>
  )
}
