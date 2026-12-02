import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { stationWhy } from '../lib/stationWhy.ts'
import type { Station } from '../types.ts'

type FocusRunProps = {
  station: Station
  today: string
  onDone: (id: string) => void
  onSkip: (id: string) => void
  onClose: () => void
}

const KIND: Record<string, string> = {
  reading: 'Read',
  video: 'Watch',
  practice: 'Practice',
}

export function FocusRun({ station, today, onDone, onSkip, onClose }: FocusRunProps) {
  const totalSec = Math.max(60, station.minutes * 60)
  const [left, setLeft] = useState(totalSec)
  const [running, setRunning] = useState(true)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          window.clearInterval(id)
          setRunning(false)
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const progress = useMemo(() => 1 - left / totalSec, [left, totalSec])
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="focus-run" role="dialog" aria-modal="true" aria-label="Focus run">
      <div className="focus-run-glow" aria-hidden="true" />
      <header className="focus-run-bar">
        <p className="eyebrow">Focus run · مسار</p>
        <button type="button" className="nav-link" onClick={onClose}>Exit</button>
      </header>

      <div className="focus-run-core">
        <p className="focus-run-why">{stationWhy(station, today)}</p>
        <h1>{station.topic.title}</h1>
        <div
          className="focus-ring"
          style={{ '--focus': `${Math.round(progress * 100)}%` } as CSSProperties}
          aria-label={`${mm}:${ss} remaining`}
        >
          <strong>{mm}:{ss}</strong>
          <span>{running ? 'in focus' : left === 0 ? 'time’s up' : 'paused'}</span>
        </div>
        <div className="focus-run-controls">
          <button type="button" className="btn-secondary" onClick={() => setRunning((v) => !v)}>
            {running ? 'Pause' : 'Resume'}
          </button>
          <button type="button" className="btn-primary" onClick={() => onDone(station.id)}>
            ✓ Nailed it
          </button>
          <button type="button" className="btn-secondary" onClick={() => onSkip(station.id)}>
            Skip
          </button>
        </div>
      </div>

      <div className="focus-run-kit">
        <p className="materials-label">Study kit for this stop</p>
        <div className="focus-kit-grid">
          {station.materials.length === 0 ? (
            <p className="quiet">No materials attached — use your own notes for this block.</p>
          ) : (
            station.materials.map((material) => (
              <a key={material.id} href={material.url} target="_blank" rel="noreferrer" className="focus-kit-card">
                <span>{KIND[material.kind] ?? material.kind}</span>
                <strong>{material.title}</strong>
                <em>{material.blurb}</em>
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
