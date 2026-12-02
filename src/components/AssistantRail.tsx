import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatMessage } from '../types.ts'
import { MagneticButton } from './MagneticButton.tsx'

type AssistantRailProps = {
  messages: ChatMessage[]
  pending: boolean
  anthropic: boolean
  onSend: (text: string) => void
}

const SUGGESTIONS = [
  'What’s left on today’s path?',
  'Find resources for organic chemistry',
  'I skipped last night — replan',
  'Explain why these stations are here',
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
            ? 'Optional AI — only allowlisted planner tools. It won’t invent URLs or stations.'
            : 'Works without an API key: generate, replan, and match catalog materials via templates.'}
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
          <p key={message.id} className={message.role === 'user' ? 'bubble is-user' : 'bubble'}>
            {message.text}
          </p>
        ))}
        {pending && <p className="bubble is-pending">Working through the allowlisted tools…</p>}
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
          placeholder="What’s left today? Replan? Find a reading?"
        />
        <MagneticButton className="btn-primary btn-small" type="submit" disabled={pending || !text.trim()}>
          Send
        </MagneticButton>
      </form>
    </aside>
  )
}
