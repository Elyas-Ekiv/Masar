import { formatMinutes } from '../lib/format.ts'
import type { AgentCard } from '../types.ts'

type AgentCardsProps = {
  cards: AgentCard[]
  onAction: (prompt: string) => void
}

const KIND_ICON: Record<string, string> = {
  reading: '📖',
  video: '▶',
  practice: '✎',
}

const STATUS_MARK: Record<string, string> = {
  planned: '○',
  done: '✓',
  skipped: '–',
}

export function AgentCards({ cards, onAction }: AgentCardsProps) {
  return (
    <div className="agent-cards">
      {cards.map((card, index) => {
        if (card.type === 'stats') {
          return (
            <div key={`stats-${index}`} className="agent-stats" role="group" aria-label="Path stats">
              {card.items.map((item) => (
                <div key={item.label} className={`agent-stat${item.tone ? ` is-${item.tone}` : ''}`}>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          )
        }
        if (card.type === 'days') {
          return (
            <div key={`days-${index}`} className="agent-days">
              {card.title && <p className="agent-card-title">{card.title}</p>}
              {card.days.map((day) => (
                <div key={day.date} className={`agent-day${day.isToday ? ' is-today' : ''}`}>
                  <header>
                    <span>{day.isToday ? '●' : '○'}</span>
                    <strong>{day.label}</strong>
                  </header>
                  <ul>
                    {day.stations.map((station) => (
                      <li key={station.id}>
                        <span className="agent-station-mark" aria-hidden="true">
                          {STATUS_MARK[station.status] ?? '○'}
                        </span>
                        <div>
                          <strong>{station.title}</strong>
                          <span className="agent-station-meta">
                            <time>{formatMinutes(station.minutes)}</time>
                            {station.kinds.length > 0 && (
                              <span className="agent-kinds">
                                {station.kinds.map((kind) => (
                                  <em key={kind}>{KIND_ICON[kind] ?? '·'} {kind}</em>
                                ))}
                              </span>
                            )}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )
        }
        if (card.type === 'materials') {
          return (
            <div key={`mats-${index}`} className="agent-materials">
              <p className="agent-card-title">Study · {card.topic}</p>
              {card.items.map((item) => (
                <a key={item.id} className="agent-material" href={item.url} target="_blank" rel="noreferrer">
                  <span className="agent-material-kind">
                    {KIND_ICON[item.kind] ?? '·'} {item.kind}
                  </span>
                  <strong>{item.title}</strong>
                  <span>{item.blurb}</span>
                  <em>{item.source} ↗</em>
                </a>
              ))}
            </div>
          )
        }
        return (
          <div key={`actions-${index}`} className="agent-actions">
            {card.items.map((item) => (
              <button key={item.prompt} type="button" onClick={() => onAction(item.prompt)}>
                {item.label}
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}
