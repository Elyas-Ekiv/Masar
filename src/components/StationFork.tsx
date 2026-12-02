import { formatMinutes } from '../lib/format.ts'
import type { Station } from '../types.ts'

type StationForkProps = {
  overdue: Station[]
  busy?: boolean
  onCatchUp: (stationId: string) => void
  onRelease: () => void
}

export function StationFork({ overdue, busy, onCatchUp, onRelease }: StationForkProps) {
  if (overdue.length === 0) return null

  const first = overdue[0]
  const minutes = overdue.reduce((sum, station) => sum + station.minutes, 0)
  const names = overdue.slice(0, 3).map((station) => station.topic.title)
  const more = overdue.length > 3 ? ` +${overdue.length - 3}` : ''

  return (
    <section className="station-fork" aria-label="Fork in the path">
      <div className="station-fork-head">
        <p className="eyebrow">Fork in the path · مسار</p>
        <h2>Two ways forward</h2>
        <p className="path-sub">
          {overdue.length} missed stop{overdue.length === 1 ? '' : 's'} behind you
          {' · '}{formatMinutes(minutes)} still on the trail
          {' · '}{names.join(', ')}{more}
        </p>
      </div>

      <div className="fork-ways">
        <button
          type="button"
          className="fork-way is-catch"
          disabled={busy}
          onClick={() => onCatchUp(first.id)}
        >
          <span className="fork-way-label">Catch up</span>
          <strong>Keep the overdue · squeeze them in</strong>
          <span>Start Focus Run on “{first.topic.title}” and clear the backlog.</span>
        </button>
        <button
          type="button"
          className="fork-way is-release"
          disabled={busy}
          onClick={onRelease}
        >
          <span className="fork-way-label">Release &amp; replan</span>
          <strong>Leave them · reshape ahead</strong>
          <span>Skip the missed stops and rebuild tomorrow’s مسار forward.</span>
        </button>
      </div>
    </section>
  )
}
