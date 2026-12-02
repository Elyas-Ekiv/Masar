import { formatMinutes } from '../lib/format.ts'
import type { Station } from '../types.ts'

type DayStripProps = {
  today: string
  stations: Station[]
  onJump?: (date: string) => void
}

const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function DayStrip({ today, stations, onJump }: DayStripProps) {
  const byDate = new Map<string, Station[]>()
  for (const station of stations) {
    const list = byDate.get(station.date) ?? []
    list.push(station)
    byDate.set(station.date, list)
  }
  const dates = [...byDate.keys()].sort()
  if (dates.length === 0) return null

  return (
    <div className="day-strip" role="list" aria-label="Week at a glance">
      {dates.map((date) => {
        const dayStations = byDate.get(date) ?? []
        const open = dayStations.filter((s) => s.status === 'planned').length
        const done = dayStations.filter((s) => s.status === 'done').length
        const minutes = dayStations
          .filter((s) => s.status !== 'skipped')
          .reduce((sum, s) => sum + s.minutes, 0)
        const [y, m, d] = date.split('-').map(Number)
        const weekday = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getDay()
        const isToday = date === today
        return (
          <button
            key={date}
            type="button"
            role="listitem"
            className={`day-chip${isToday ? ' is-today' : ''}${open === 0 && done > 0 ? ' is-clear' : ''}`}
            onClick={() => onJump?.(date)}
          >
            <span className="day-chip-name">{isToday ? 'Today' : SHORT[weekday]}</span>
            <strong>{d}</strong>
            <span className="day-chip-meta">
              {open > 0 ? `${open} left` : done > 0 ? 'Clear' : '—'}
            </span>
            <span className="day-chip-mins">{formatMinutes(minutes)}</span>
            <span className="day-chip-dots" aria-hidden="true">
              {dayStations.slice(0, 4).map((station) => (
                <i key={station.id} className={`is-${station.status}`} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}
