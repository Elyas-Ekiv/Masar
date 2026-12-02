import { formatMinutes } from '../lib/format.ts'
import type { Station } from '../types.ts'

type NextUpHeroProps = {
  station: Station
  busy?: boolean
  onDone: (id: string) => void
  onSkip: (id: string) => void
}

export function NextUpHero({ station, busy, onDone, onSkip }: NextUpHeroProps) {
  return (
    <section className="next-hero" aria-label="Next up">
      <p className="eyebrow">Do this next</p>
      <div className="next-hero-main">
        <div>
          <h2>{station.topic.title}</h2>
          <p className="quiet">
            {formatMinutes(station.minutes)} · due {station.topic.deadline} · mastery {station.topic.mastery}%
          </p>
        </div>
        <div className="next-hero-actions">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => onDone(station.id)}>
            Mark done
          </button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => onSkip(station.id)}>
            Skip
          </button>
        </div>
      </div>
      {station.materials.length > 0 && (
        <div className="next-hero-materials">
          {station.materials.map((material) => (
            <a key={material.id} href={material.url} target="_blank" rel="noreferrer">
              <span>{material.kind}</span>
              <strong>{material.title}</strong>
            </a>
          ))}
        </div>
      )}
    </section>
  )
}
