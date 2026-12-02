import type { CSSProperties } from 'react'
import { formatMinutes, formatMonthDay, formatWeekday, weekTitle, weekdayIndex } from '../lib/dates.ts'
import { topicTone } from '../lib/tone.ts'
import type { PinnedResource, Risk, Session, Topic } from '../types.ts'

type WeekBoardProps = {
  today: string
  dates: string[]
  weekOffset: number
  topics: Topic[]
  sessions: Session[]
  risks: Risk[]
  pins: PinnedResource[]
  availability: number[]
  selectedId: string | null
  onOffset: (offset: number) => void
  onOpen: (id: string) => void
}

export function WeekBoard({
  today,
  dates,
  weekOffset,
  topics,
  sessions,
  risks,
  pins,
  availability,
  selectedId,
  onOffset,
  onOpen,
}: WeekBoardProps) {
  const start = dates[0] ?? today
  const end = dates[6] ?? today
  const later = sessions.filter((session) => session.status === 'planned' && session.date > end).length
  const risk = risks.find((item) => item.unscheduledMinutes > 0 || item.overdue)
  const riskTopic = risk ? topics.find((topic) => topic.id === risk.topicId) : undefined

  return (
    <section className="week" aria-labelledby="week-heading">
      <header className="week-head">
        <div>
          <h2 id="week-heading">{weekTitle(weekOffset, start)}</h2>
          <p>{formatMonthDay(start)} – {formatMonthDay(end)}</p>
        </div>
        <div className="week-nav">
          <button type="button" onClick={() => onOffset(weekOffset - 1)} aria-label="Previous week">←</button>
          {weekOffset !== 0 && (
            <button type="button" onClick={() => onOffset(0)}>This week</button>
          )}
          <button type="button" onClick={() => onOffset(weekOffset + 1)} aria-label="Next week">→</button>
        </div>
      </header>

      {risk && riskTopic && (
        <button type="button" className={risk.unscheduledMinutes > 0 ? 'callout is-clay' : 'callout'} onClick={() => onOpen(riskTopic.id)}>
          {riskMessage(riskTopic, risk)}
        </button>
      )}

      <div className="week-board">
        {dates.map((date) => {
          const capacity = availability[weekdayIndex(date)] ?? 0
          const daySessions = sessions
            .filter((session) => session.date === date)
            .sort((a, b) => {
              if (a.status !== b.status) return a.status === 'done' ? -1 : 1
              const aTopic = topics.find((topic) => topic.id === a.topicId)
              const bTopic = topics.find((topic) => topic.id === b.topicId)
              return (aTopic?.deadline ?? '').localeCompare(bTopic?.deadline ?? '')
            })
          const isToday = date === today
          return (
            <section key={date} className={isToday ? 'week-day is-today' : 'week-day'}>
              <header>
                <span className="week-day-name">{formatWeekday(date)}</span>
                <span className="week-day-num">{formatMonthDay(date).split(' ')[0]}</span>
              </header>
              {capacity === 0 && daySessions.length === 0 && <p className="week-empty">Off</p>}
              {capacity > 0 && daySessions.length === 0 && date >= today && (
                <p className="week-empty">{formatMinutes(capacity)}</p>
              )}
              {daySessions.map((session) => {
                const topic = topics.find((item) => item.id === session.topicId)
                if (!topic) return null
                const tone = topicTone(topic.id)
                const pin = pins.find((item) => item.topicId === topic.id)
                return (
                  <button
                    key={session.id}
                    type="button"
                    className={`week-pill${session.topicId === selectedId ? ' is-selected' : ''}${session.status === 'done' ? ' is-done' : ''}`}
                    style={{ '--tone': tone.bg, '--tone-ink': tone.ink, '--tone-bar': tone.bar } as CSSProperties}
                    onClick={() => onOpen(topic.id)}
                  >
                    <span className="week-pill-title">{topic.title}</span>
                    <span className="week-pill-meta">
                      {formatMinutes(session.minutes)}
                      {pin ? ` · ${pin.title}` : ''}
                    </span>
                  </button>
                )
              })}
            </section>
          )
        })}
      </div>
      {later > 0 && (
        <p className="later-note">{later} more {later === 1 ? 'session' : 'sessions'} after this week.</p>
      )}
    </section>
  )
}

function riskMessage(topic: Topic, risk: Risk): string {
  const amount = formatMinutes(risk.unscheduledMinutes)
  if (risk.overdue && risk.unscheduledMinutes > 0) {
    return `${topic.title} is past due, and ${amount} still does not fit.`
  }
  if (risk.overdue) {
    return `${topic.title} is past due. Remaining work is in the next open slots.`
  }
  return `${topic.title} is short ${amount} before the deadline.`
}
