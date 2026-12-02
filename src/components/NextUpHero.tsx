import { formatMinutes, weightLabel } from '../lib/format.ts'
import { stationWhy } from '../lib/stationWhy.ts'
import type { Station } from '../types.ts'

type NextUpHeroProps = {
  station: Station
  today: string
  busy?: boolean
  leftToday?: number
  onFocusRun: (id: string) => void
  onDone: (id: string) => void
  onSkip: (id: string) => void
}

const KIND_MARK: Record<string, string> = {
  reading: 'Read',
  video: 'Watch',
  practice: 'Practice',
}

export function NextUpHero({
  station,
  today,
  busy,
  leftToday = 1,
  onFocusRun,
  onDone,
  onSkip,
}: NextUpHeroProps) {
  return (
    <section className="next-hero" aria-label="Next up">
      <div className="next-hero-banner">
        <p className="eyebrow">Station 1 · Do this now</p>
        <span className="next-hero-count">
          {leftToday} left today
        </span>
      </div>
      <div className="next-hero-main">
        <div>
          <h2>{station.topic.title}</h2>
          <p className="station-why">{stationWhy(station, today)}</p>
          <div className="next-hero-chips">
            <span>{formatMinutes(station.minutes)}</span>
            <span>{weightLabel(station.topic.weight)} priority</span>
            <span>Mastery {station.topic.mastery}%</span>
            <span>Due {station.topic.deadline}</span>
          </div>
        </div>
        <div className="next-hero-actions">
          <button
            type="button"
            className="btn-primary next-hero-done"
            disabled={busy}
            onClick={() => onFocusRun(station.id)}
          >
            Start Focus Run
          </button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => onDone(station.id)}>
            ✓ Nailed it
          </button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => onSkip(station.id)}>
            Skip for now
          </button>
        </div>
      </div>
      {station.materials.length > 0 && (
        <div className="next-hero-materials">
          {station.materials.map((material) => (
            <a key={material.id} href={material.url} target="_blank" rel="noreferrer">
              <span>{KIND_MARK[material.kind] ?? material.kind}</span>
              <strong>{material.title}</strong>
              <em>{material.source}</em>
            </a>
          ))}
        </div>
      )}
      <p className="next-hero-hint">Start a Focus Run for an immersive timer + kit — or clear the station when you’re done.</p>
    </section>
  )
}
