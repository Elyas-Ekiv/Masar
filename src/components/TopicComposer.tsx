import { useState, type FormEvent, type RefObject } from 'react'
import { addDays, parseHours } from '../lib/dates.ts'
import { clampWeight, priorityFromWeight } from '../lib/weight.ts'
import type { Priority } from '../types.ts'

type TopicComposerProps = {
  today: string
  titleRef?: RefObject<HTMLInputElement | null>
  compact?: boolean
  onAdd: (input: { title: string; deadline: string; estimatedMinutes: number; priority: Priority; weight: number }) => void
}

export function TopicComposer({ today, titleRef, compact, onAdd }: TopicComposerProps) {
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState(() => addDays(today, 7))
  const [hours, setHours] = useState('2')
  const [weight, setWeight] = useState(5)

  function submit(event: FormEvent) {
    event.preventDefault()
    const estimatedMinutes = parseHours(hours)
    const nextTitle = title.trim()
    if (!nextTitle || !deadline || estimatedMinutes === null) return
    const nextWeight = clampWeight(weight)
    onAdd({
      title: nextTitle,
      deadline,
      estimatedMinutes,
      weight: nextWeight,
      priority: priorityFromWeight(nextWeight),
    })
    setTitle('')
    setHours('2')
    setWeight(5)
    setDeadline(addDays(today, 7))
  }

  return (
    <form className={compact ? 'composer is-compact' : 'composer'} onSubmit={submit}>
      <label className="composer-title">
        <span className="sr-only">What are you studying?</span>
        <input
          ref={titleRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What are you studying?"
          required
          autoComplete="off"
        />
      </label>
      <div className="composer-row">
        <label>
          Due
          <input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} required />
        </label>
        <label>
          Hours it needs
          <input
            type="number"
            min={0.5}
            max={400}
            step={0.5}
            inputMode="decimal"
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            required
          />
        </label>
        <label className="weight-field">
          Significance {weight}/10
          <input
            type="range"
            min={1}
            max={10}
            value={weight}
            onChange={(event) => setWeight(Number(event.target.value))}
          />
        </label>
      </div>
      <button className="btn-primary" type="submit">{compact ? 'Add to this week' : 'Begin this path'}</button>
    </form>
  )
}
