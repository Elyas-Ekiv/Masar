import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatMessage } from '../types.ts'
import { AgentCards } from './AgentCards.tsx'
import { MagneticButton } from './MagneticButton.tsx'

type AssistantRailProps = {
  messages: ChatMessage[]
  pending: boolean
  anthropic: boolean
  onSend: (text: string) => void
}

const SUGGESTIONS = [
  'What’s left on today’s path?',
  'I’m tired — what should I focus on tonight?',
  'Find resources for organic chemistry',
  'How should I study modernism this week?',
]

export function AssistantRail({ messages, pending, anthropic, onSend }: AssistantRailProps) {
  const [text, setText] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages, pending])

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = text.trim()
    if (!next || pending) return
    onSend(next)
    setText('')
  }

  return (
    <aside className="agent" aria-label="Study assistant">
      <div className="agent-glow" aria-hidden="true" />
      <header className="agent-head">
        <p className="eyebrow">Study assistant</p>
        <h2>Manage the day.</h2>
        <p className="agent-status">
          {anthropic
            ? 'Replies show stations, times, and real catalog links — not a wall of text.'
            : 'Structured path cards work without an API key. Generate / Skip / Replan always work too.'}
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
            <p key={message.id} className="bubble is-user">{message.text}</p>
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
          placeholder="Ask anything — tonight’s focus, materials, deadlines…"
        />
        <MagneticButton className="btn-primary btn-small" type="submit" disabled={pending || !text.trim()}>
          Send
        </MagneticButton>
      </form>
    </aside>
  )
}
