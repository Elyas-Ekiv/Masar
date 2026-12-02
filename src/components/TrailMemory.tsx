import { useMemo } from 'react'
import type { Station } from '../types.ts'

type TrailMemoryProps = {
  stations: Station[]
  limit?: number
  onOpen: (stationId: string) => void
}

export function TrailMemory({ stations, limit = 5, onOpen }: TrailMemoryProps) {
  const walked = useMemo(
    () => stations.filter((station) => station.status === 'done').slice(-limit),
    [stations, limit],
  )

  if (walked.length === 0) return null

  const titles = walked.map((station) => station.topic.title)
  const narrative = titles.length === 1
    ? `You walked ${titles[0]}`
    : `You walked ${titles.slice(0, -1).join(' → ')} → ${titles[titles.length - 1]}`

  return (
    <section className="trail-memory" aria-label="Trail memory">
      <div className="trail-memory-head">
        <p className="eyebrow">Trail memory</p>
        <p className="trail-narrative">{narrative}</p>
      </div>
      <ol className="trail-prints">
        {walked.map((station, index) => (
          <li key={station.id}>
            <button
              type="button"
              className="trail-print"
              onClick={() => onOpen(station.id)}
              title={`Revisit ${station.topic.title}`}
            >
              <span className="trail-print-mark" aria-hidden="true">
                {index === walked.length - 1 ? '◆' : '✓'}
              </span>
              <span className="trail-print-copy">
                <strong>{station.topic.title}</strong>
                <em>{station.date.slice(5)}</em>
              </span>
            </button>
            {index < walked.length - 1 && <span className="trail-print-link" aria-hidden="true" />}
          </li>
        ))}
      </ol>
      <p className="quiet trail-hint">Tap a print to reopen materials — the path you already walked.</p>
    </section>
  )
}
