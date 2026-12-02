import { useEffect, useState } from 'react'
import { formatMinutes, weightLabel } from '../lib/format.ts'
import type { Station } from '../types.ts'

type StationCardProps = {
  station: Station
  featured?: boolean
  onDone: (id: string) => void
  onSkip: (id: string) => void
  onReset: (id: string) => void
}

export function StationCard({ station, featured, onDone, onSkip, onReset }: StationCardProps) {
  const collapsedByDefault = station.status === 'done' || station.status === 'skipped'
  const [expanded, setExpanded] = useState(!collapsedByDefault)

  useEffect(() => {
    setExpanded(station.status === 'planned')
  }, [station.status, station.id])

  const minimized = !expanded

  return (
    <article
      className={`station${featured ? ' is-featured' : ''} is-${station.status}${minimized ? ' is-minimized' : ''}`}
    >
      <div className="station-top">
        <button
          type="button"
          className="station-summary"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          <p className="station-kicker">
            {station.status === 'done' ? '✓ Done' : station.status === 'skipped' ? '– Skipped' : 'To do'}
            {' · '}
            {formatMinutes(station.minutes)}
            {minimized && station.materials.length > 0 ? ` · ${station.materials.length} materials` : ''}
          </p>
          <h3>{station.topic.title}</h3>
          {!minimized && (
            <p className="station-meta">
              Mastery {station.topic.mastery}% · {weightLabel(station.topic.weight)} priority · due {station.topic.deadline}
            </p>
          )}
        </button>
        {station.status === 'planned' ? (
          <div className="station-actions">
            <button type="button" className="btn-primary btn-small" onClick={() => onDone(station.id)}>Mark done</button>
            <button type="button" className="btn-secondary btn-small" onClick={() => onSkip(station.id)}>Skip</button>
          </div>
        ) : (
          <div className="station-actions">
            <button type="button" className="btn-secondary btn-small" onClick={() => setExpanded((value) => !value)}>
              {minimized ? 'Expand' : 'Minimize'}
            </button>
            <button type="button" className="btn-secondary btn-small" onClick={() => onReset(station.id)}>Put back</button>
          </div>
        )}
      </div>
      {!minimized && (
        <div className="materials">
          <p className="materials-label">Study with</p>
          {station.materials.length === 0 ? (
            <p className="quiet">No catalog match for this station yet.</p>
          ) : (
            station.materials.map((material) => (
              <a key={material.id} className="material" href={material.url} target="_blank" rel="noreferrer">
                <span className="material-kind">{material.kind}</span>
                <strong>{material.title}</strong>
                <span>{material.blurb}</span>
                <em>{material.source}</em>
              </a>
            ))
          )}
        </div>
      )}
    </article>
  )
}
