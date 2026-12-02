import { formatMinutes } from '../lib/format.ts'
import type { Station } from '../types.ts'

type PathMapProps = {
  today: string
  stations: Station[]
  activeId?: string
  onSelect?: (stationId: string) => void
}

export function PathMap({ today, stations, activeId, onSelect }: PathMapProps) {
  const openOrDone = stations.filter((s) => s.status !== 'skipped')
  if (openOrDone.length === 0) return null

  const width = 640
  const height = 120
  const pad = 36
  const n = openOrDone.length
  const points = openOrDone.map((station, index) => {
    const t = n === 1 ? 0.5 : index / (n - 1)
    const x = pad + t * (width - pad * 2)
    const wave = Math.sin(t * Math.PI * 2) * 18
    const y = height / 2 + wave
    return { station, x, y, index }
  })

  const pathD = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ')

  return (
    <section className="path-map" aria-label="Your study path map">
      <div className="path-map-head">
        <div>
          <p className="eyebrow">مسار map</p>
          <h2>Your week as a path</h2>
        </div>
        <p className="quiet">Not a calendar grid — a route of timed stops with materials at each one.</p>
      </div>
      <svg className="path-map-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Week path">
        <path className="path-map-line" d={pathD} fill="none" />
        {points.map(({ station, x, y }) => {
          const isToday = station.date === today
          const isActive = station.id === activeId
          const done = station.status === 'done'
          return (
            <g
              key={station.id}
              className={`path-map-node${isToday ? ' is-today' : ''}${isActive ? ' is-active' : ''}${done ? ' is-done' : ''}`}
              transform={`translate(${x} ${y})`}
              onClick={() => onSelect?.(station.id)}
              style={{ cursor: onSelect ? 'pointer' : 'default' }}
            >
              <circle r={isActive ? 11 : 8} />
              <title>
                {station.topic.title} · {formatMinutes(station.minutes)} · {station.date}
              </title>
            </g>
          )
        })}
      </svg>
      <div className="path-map-legend">
        {points.slice(0, 6).map(({ station }) => (
          <button
            key={station.id}
            type="button"
            className={`path-map-chip${station.id === activeId ? ' is-on' : ''}${station.status === 'done' ? ' is-done' : ''}`}
            onClick={() => onSelect?.(station.id)}
          >
            <strong>{station.topic.title}</strong>
            <span>{station.date === today ? 'Today' : station.date.slice(5)} · {formatMinutes(station.minutes)}</span>
          </button>
        ))}
        {points.length > 6 && <span className="quiet">+{points.length - 6} more stops</span>}
      </div>
    </section>
  )
}
