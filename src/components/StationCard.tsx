import { useEffect, useState } from 'react'
import { formatMinutes, weightLabel } from '../lib/format.ts'
import { stationWhy } from '../lib/stationWhy.ts'
import type { Station } from '../types.ts'

type StationCardProps = {
  station: Station
  today: string
  featured?: boolean
  step?: number
  onDone: (id: string) => void
  onSkip: (id: string) => void
  onReset: (id: string) => void
  onFocusRun?: (id: string) => void
}

const KIND_MARK: Record<string, string> = {
  reading: 'Read',
  video: 'Watch',
  practice: 'Practice',
}

export function StationCard({
  station,
  today,
  featured,
  step,
  onDone,
  onSkip,
  onReset,
  onFocusRun,
}: StationCardProps) {
  const collapsedByDefault = station.status === 'done' || station.status === 'skipped'
  const [expanded, setExpanded] = useState(!collapsedByDefault)
  const [pop, setPop] = useState(false)

  useEffect(() => {
    setExpanded(station.status === 'planned')
  }, [station.status, station.id])

  const minimized = !expanded
  const open = station.status === 'planned'

  function markDone() {
    setPop(true)
    window.setTimeout(() => onDone(station.id), 180)
  }

  return (
    <article
      id={`station-${station.id}`}
      className={`station${featured ? ' is-featured' : ''} is-${station.status}${minimized ? ' is-minimized' : ''}${pop ? ' is-pop' : ''}`}
    >
      <div className="station-rail" aria-hidden="true">
        {typeof step === 'number' ? <span className="station-step">{step}</span> : <span className="station-dot" />}
      </div>

      <div className="station-body">
        <div className="station-top">
          <button
            type="button"
            className="station-summary"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            <div className="station-badges">
              <span className={`station-pill is-${station.status}`}>
                {station.status === 'done' ? 'Done' : station.status === 'skipped' ? 'Skipped' : 'Up next'}
              </span>
              <span className="station-pill is-time">{formatMinutes(station.minutes)}</span>
              {!minimized && (
                <span className="station-pill is-soft">{weightLabel(station.topic.weight)}</span>
              )}
            </div>
            <h3>{station.topic.title}</h3>
            {!minimized && (
              <>
                <p className="station-meta">
                  Mastery {station.topic.mastery}% · due {station.topic.deadline}
                </p>
                <p className="station-why">{stationWhy(station, today)}</p>
              </>
            )}
            {minimized && station.materials.length > 0 && (
              <p className="station-meta">{station.materials.length} materials tucked away</p>
            )}
          </button>

          {open ? (
            <div className="station-actions">
              {onFocusRun && (
                <button type="button" className="btn-secondary btn-small" onClick={() => onFocusRun(station.id)}>
                  Focus
                </button>
              )}
              <button
                type="button"
                className="station-check"
                aria-label={`Mark ${station.topic.title} done`}
                onClick={markDone}
              >
                <span>✓</span>
              </button>
              <button type="button" className="btn-secondary btn-small" onClick={() => onSkip(station.id)}>
                Skip
              </button>
            </div>
          ) : (
            <div className="station-actions">
              <button type="button" className="btn-secondary btn-small" onClick={() => setExpanded((value) => !value)}>
                {minimized ? 'Open' : 'Hide'}
              </button>
              <button type="button" className="btn-secondary btn-small" onClick={() => onReset(station.id)}>
                Undo
              </button>
            </div>
          )}
        </div>

        {!minimized && (
          <div className="materials">
            <p className="materials-label">Study kit</p>
            {station.materials.length === 0 ? (
              <p className="quiet">No catalog match for this station yet.</p>
            ) : (
              <div className="material-row">
                {station.materials.map((material) => (
                  <a key={material.id} className="material" href={material.url} target="_blank" rel="noreferrer">
                    <span className="material-kind">{KIND_MARK[material.kind] ?? material.kind}</span>
                    <strong>{material.title}</strong>
                    <em>{material.source}</em>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
