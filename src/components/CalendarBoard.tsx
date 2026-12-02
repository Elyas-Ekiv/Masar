import { useRef, type CSSProperties } from 'react'
import {
  formatMonthDay,
  formatWeekday,
  monthGrid,
  monthTitle,
  sameMonth,
  weekDates,
  weekTitle,
} from '../lib/dates.ts'
import { usePointerField } from '../hooks/useMotion.ts'
import { topicTone } from '../lib/tone.ts'
import type { CalendarEvent, Session, Topic } from '../types.ts'

type CalendarBoardProps = {
  today: string
  cursor: string
  mode: 'month' | 'week'
  weekOffset: number
  topics: Topic[]
  sessions: Session[]
  events: CalendarEvent[]
  selectedId: string | null
  onCursor: (iso: string) => void
  onOffset: (offset: number) => void
  onOpen: (id: string) => void
}

export function CalendarBoard({
  today,
  cursor,
  mode,
  weekOffset,
  topics,
  sessions,
  events,
  selectedId,
  onCursor,
  onOffset,
  onOpen,
}: CalendarBoardProps) {
  const days = mode === 'month' ? monthGrid(cursor) : weekDates(today, weekOffset)
  const title = mode === 'month' ? monthTitle(cursor) : weekTitle(weekOffset, days[0] ?? today)
  const gridRef = useRef<HTMLDivElement>(null)
  usePointerField(gridRef)

  return (
    <section className="calendar" aria-label="Study calendar">
      <div className="calendar-aura" aria-hidden="true" />
      <header className="calendar-head">
        <div className="calendar-title-block">
          <p className="eyebrow">{mode === 'month' ? 'Calendar' : 'This week'}</p>
          <h1 className="title-mask" key={title}>
            {title.split(' ').map((word) => (
              <span key={`${title}-${word}`}>
                <span>{word}</span>
              </span>
            ))}
          </h1>
        </div>
        <div className="week-nav">
          <button
            type="button"
            aria-label="Previous"
            onClick={() => mode === 'month'
              ? onCursor(shiftMonth(cursor, -1))
              : onOffset(weekOffset - 1)}
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => {
              onCursor(today)
              onOffset(0)
            }}
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => mode === 'month'
              ? onCursor(shiftMonth(cursor, 1))
              : onOffset(weekOffset + 1)}
          >
            →
          </button>
        </div>
      </header>

      <div
        ref={gridRef}
        className={mode === 'month' ? 'cal-grid is-month' : 'cal-grid is-week'}
      >
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => (
          <p key={name} className="cal-dow">{name}</p>
        ))}
        {days.map((date) => {
          const daySessions = sessions.filter((session) => session.date === date)
          const dayEvents = events.filter((event) => event.date === date)
          const muted = mode === 'month' && !sameMonth(date, cursor)
          const firstSession = daySessions[0]
          const firstTopic = firstSession
            ? topics.find((item) => item.id === firstSession.topicId)
            : undefined
          return (
            <article
              key={date}
              className={`cal-day${date === today ? ' is-today' : ''}${muted ? ' is-muted' : ''}${daySessions.length ? ' has-sessions' : ''}`}
              onClick={() => {
                if (mode === 'month' && firstTopic) onOpen(firstTopic.id)
              }}
              onKeyDown={(event) => {
                if (mode !== 'month' || !firstTopic) return
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onOpen(firstTopic.id)
                }
              }}
              role={mode === 'month' && firstTopic ? 'button' : undefined}
              tabIndex={mode === 'month' && firstTopic ? 0 : undefined}
            >
              <header>
                <span>{formatWeekday(date)}</span>
                <strong>{formatMonthDay(date).split(' ')[0]}</strong>
              </header>
              {dayEvents.map((event) => (
                <p key={event.id} className="cal-busy">{event.title}</p>
              ))}
              <div className="cal-dots" aria-hidden="true">
                {daySessions.slice(0, 3).map((session) => {
                  const topic = topics.find((item) => item.id === session.topicId)
                  if (!topic) return null
                  const tone = topicTone(topic.id)
                  return (
                    <i
                      key={`dot-${session.id}`}
                      style={{ background: tone.bar } as CSSProperties}
                    />
                  )
                })}
              </div>
              <div className="cal-session-list">
                {daySessions.map((session) => {
                  const topic = topics.find((item) => item.id === session.topicId)
                  if (!topic) return null
                  const tone = topicTone(topic.id)
                  return (
                    <button
                      key={session.id}
                      type="button"
                      className={`cal-event${session.topicId === selectedId ? ' is-selected' : ''}${session.status === 'done' ? ' is-done' : ''}`}
                      style={{ '--tone': tone.bg, '--tone-ink': tone.ink, '--tone-bar': tone.bar } as CSSProperties}
                      onClick={(event) => {
                        event.stopPropagation()
                        onOpen(topic.id)
                      }}
                    >
                      <span>{topic.title}</span>
                      <em>{Math.round(session.minutes / 60 * 10) / 10}h</em>
                    </button>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function shiftMonth(iso: string, delta: number): string {
  const [year, month] = iso.split('-').map(Number)
  const date = new Date(year ?? 2026, (month ?? 1) - 1 + delta, 1)
  const nextYear = date.getFullYear()
  const nextMonth = String(date.getMonth() + 1).padStart(2, '0')
  return `${nextYear}-${nextMonth}-01`
}
