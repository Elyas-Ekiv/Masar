import { formatMinutes } from '../lib/format.ts'
import type { Station } from '../types.ts'

type StationCardProps = {
  station: Station
  featured?: boolean
  onDone: (id: string) => void
  onSkip: (id: string) => void
  onReset: (id: string) => void
}

export function StationCard({ station, featured, onDone, onSkip, onReset }: StationCardProps) {
  return (
    <article className={`station${featured ? ' is-featured' : ''} is-${station.status}`}>
      <div className="station-top">
        <div>
          <p className="station-kicker">
            {station.status === 'done' ? 'Checked off' : station.status === 'skipped' ? 'Skipped' : 'To do'}
            {' · '}
            {formatMinutes(station.minutes)}
          </p>
          <h3>{station.topic.title}</h3>
          <p className="station-meta">
            Mastery {station.topic.mastery}% · weight {station.topic.weight}/10 · due {station.topic.deadline}
          </p>
        </div>
        {station.status === 'planned' ? (
          <div className="station-actions">
            <button type="button" className="btn-primary btn-small" onClick={() => onDone(station.id)}>Mark done</button>
            <button type="button" className="btn-secondary btn-small" onClick={() => onSkip(station.id)}>Skip</button>
          </div>
        ) : (
          <button type="button" className="btn-secondary btn-small" onClick={() => onReset(station.id)}>Put back</button>
        )}
      </div>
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
    </article>
  )
}
