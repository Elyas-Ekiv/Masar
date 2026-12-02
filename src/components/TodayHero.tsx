import type { CSSProperties } from 'react'
import { deadlineLabel, formatDisplayDate, formatMinutes } from '../lib/dates.ts'
import { topicTone } from '../lib/tone.ts'
import type { PinnedResource, Session, Topic } from '../types.ts'
import { IconCheck } from './Icons.tsx'

type TodayHeroProps = {
  today: string
  openMinutes: number
  sessions: Session[]
  topics: Topic[]
  pins: PinnedResource[]
  selectedId: string | null
  onToggle: (session: Session) => void
  onOpen: (id: string) => void
}

export function TodayHero({
  today,
  openMinutes,
  sessions,
  topics,
  pins,
  selectedId,
  onToggle,
  onOpen,
}: TodayHeroProps) {
  const first = sessions.find((session) => session.status === 'planned')
  const firstTopic = first ? topics.find((topic) => topic.id === first.topicId) : undefined
  const remaining = sessions.filter((session) => session.status === 'planned').length
  const logged = sessions.filter((session) => session.status === 'done').length

  let lead = 'A clear day. The rest of the week is below.'
  if (firstTopic && remaining === 1) lead = `Start with ${firstTopic.title}.`
  else if (firstTopic) lead = `Start with ${firstTopic.title}. ${remaining} sessions still sit on today.`
  else if (logged > 0) lead = 'Today’s session is logged. The rest of the week is below.'
  if (openMinutes > 0 && sessions.length > 0) lead += ` ${formatMinutes(openMinutes)} still open.`

  return (
    <section className="today">
      <p className="eyebrow">{formatDisplayDate(today)}</p>
      <div className="today-head">
        <h2>Today</h2>
      </div>
      <p className="today-lead">{lead}</p>
      {sessions.length > 0 && (
        <div className="today-sessions">
          {sessions.map((session) => {
            const topic = topics.find((item) => item.id === session.topicId)
            if (!topic) return null
            const pin = pins.find((item) => item.topicId === topic.id)
            const extra = pins.filter((item) => item.topicId === topic.id).length - (pin ? 1 : 0)
            const done = session.status === 'done'
            const tone = topicTone(topic.id)
            return (
              <article
                key={session.id}
                className={`study-card${session.topicId === selectedId ? ' is-selected' : ''}${done ? ' is-done' : ''}`}
                style={{ '--tone': tone.bg, '--tone-ink': tone.ink, '--tone-bar': tone.bar } as CSSProperties}
              >
                <button
                  type="button"
                  className={done ? 'check is-done' : 'check'}
                  aria-pressed={done}
                  aria-label={done ? `Undo logged session for ${topic.title}` : `Mark ${topic.title} session done`}
                  onClick={() => onToggle(session)}
                >
                  {done && <IconCheck />}
                </button>
                <button type="button" className="study-body" onClick={() => onOpen(topic.id)}>
                  <span className="study-title">{topic.title}</span>
                  <span className="study-meta">
                    {formatMinutes(session.minutes)}
                    {done ? ' logged' : ` · ${deadlineLabel(topic.deadline, today)}`}
                  </span>
                  {pin ? (
                    <span className="study-pin">
                      {pin.title}
                      {extra > 0 ? ` +${extra}` : ''}
                    </span>
                  ) : (
                    <span className="study-pin is-empty">Find something to study with</span>
                  )}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
