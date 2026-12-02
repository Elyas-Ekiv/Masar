import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatMessage } from '../types.ts'
import { MagneticButton } from './MagneticButton.tsx'

type AgentChatProps = {
  messages: ChatMessage[]
  pending: boolean
  anthropic: boolean
  onSend: (text: string) => void
}

const SUGGESTIONS = [
  'I can study weeknights 2 hours and weekends 4 hours',
  'Add linear algebra due in 12 days, 7 hours, weight 8',
  'The essay is more important — set its weight to 10',
]

export function AgentChat({ messages, pending, anthropic, onSend }: AgentChatProps) {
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
    <aside className="agent" aria-label="Masar agent">
      <div className="agent-glow" aria-hidden="true" />
      <header className="agent-head">
        <p className="eyebrow">Masar</p>
        <h2>Tell me when you can study.</h2>
        <p className="agent-status">
          {anthropic ? 'Claude is on this calendar.' : 'Claude is waiting on an API key. I can still set hours from a clear sentence.'}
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
        {pending && <p className="bubble is-pending">Laying that onto the calendar…</p>}
        <div ref={endRef} />
      </div>
      <form className="agent-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="agent-input">Message Masar</label>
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
          placeholder="Tuesday 90 minutes. The essay matters most."
        />
        <MagneticButton
          className="btn-primary btn-small"
          type="submit"
          disabled={pending || !text.trim()}
        >
          Send
        </MagneticButton>
      </form>
    </aside>
  )
}
