import { deadlineLabel } from '../lib/dates.ts'
import { topicSnapshot } from '../lib/planner.ts'
import { topicTone } from '../lib/tone.ts'
import type { CSSProperties } from 'react'
import type { Risk, Session, StudyLog, Topic } from '../types.ts'

type TopicRailProps = {
  today: string
  topics: Topic[]
  logs: StudyLog[]
  sessions: Session[]
  risks: Risk[]
  selectedId: string | null
  onOpen: (id: string) => void
  onNew: () => void
}

export function TopicRail({
  today,
  topics,
  logs,
  sessions,
  risks,
  selectedId,
  onOpen,
  onNew,
}: TopicRailProps) {
  const ordered = [...topics].sort((a, b) => a.deadline.localeCompare(b.deadline))

  return (
    <section className="rail" aria-label="Topics">
      {ordered.map((topic) => {
        const snap = topicSnapshot(topic, logs, sessions, risks)
        const tone = topicTone(topic.id)
        return (
          <button
            key={topic.id}
            type="button"
            className={topic.id === selectedId ? 'rail-chip is-selected' : 'rail-chip'}
            style={{ '--tone': tone.bg, '--tone-ink': tone.ink, '--tone-bar': tone.bar } as CSSProperties}
            onClick={() => onOpen(topic.id)}
          >
            <span className="rail-title">{topic.title}</span>
            <span className="rail-meta">
              {snap.remaining <= 0 ? 'Finished' : deadlineLabel(topic.deadline, today)}
            </span>
          </button>
        )
      })}
      <button type="button" className="rail-chip is-add" onClick={onNew}>
        <span className="rail-title">New topic</span>
        <span className="rail-meta">Add to this week</span>
      </button>
    </section>
  )
}
