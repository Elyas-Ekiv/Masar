import { useEffect, useState } from 'react'
import type { DayPulse, DayPulseFeel } from '../types.ts'

type PathPulseProps = {
  open: boolean
  busy?: boolean
  lastPulse?: DayPulse | null
  onClose: () => void
  onSave: (feel: DayPulseFeel, note: string) => Promise<void>
  onReshape: () => Promise<void>
}

const FEELS: { id: DayPulseFeel; label: string; hint: string }[] = [
  { id: 'light', label: 'Light', hint: 'Energy still in the trail' },
  { id: 'steady', label: 'Steady', hint: 'Walked it as planned' },
  { id: 'heavy', label: 'Heavy', hint: 'Today pressed hard' },
]

export function PathPulse({
  open,
  busy,
  lastPulse,
  onClose,
  onSave,
  onReshape,
}: PathPulseProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [feel, setFeel] = useState<DayPulseFeel | null>(null)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!open) return
    setStep(1)
    setFeel(lastPulse?.feel ?? null)
    setNote(lastPulse?.note ?? '')
    setSaved(false)
  }, [open, lastPulse])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  async function chooseFeel(next: DayPulseFeel) {
    setFeel(next)
    setStep(2)
  }

  async function commitPulse() {
    if (!feel) return
    await onSave(feel, note.trim())
    setSaved(true)
    setStep(3)
  }

  return (
    <div className="path-pulse" role="dialog" aria-modal="true" aria-label="Close the day">
      <button type="button" className="path-pulse-backdrop" aria-label="Close" onClick={onClose} />
      <div className="path-pulse-card">
        <header className="path-pulse-head">
          <div>
            <p className="eyebrow">Path pulse · مسار</p>
            <h2>
              {step === 1 && 'How did today feel?'}
              {step === 2 && 'One line for the trail'}
              {step === 3 && 'Reshape tomorrow'}
            </h2>
          </div>
          <button type="button" className="nav-link" onClick={onClose}>Exit</button>
        </header>

        <div className="path-pulse-steps" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={step >= n ? 'is-on' : ''} />
          ))}
        </div>

        {step === 1 && (
          <div className="path-pulse-feels">
            {FEELS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`pulse-feel is-${option.id}${feel === option.id ? ' is-picked' : ''}`}
                disabled={busy}
                onClick={() => void chooseFeel(option.id)}
              >
                <strong>{option.label}</strong>
                <span>{option.hint}</span>
              </button>
            ))}
          </div>
        )}

        {step === 2 && feel && (
          <div className="path-pulse-note">
            <p className="quiet">
              Today felt <em>{feel}</em>. Leave a whisper for tomorrow’s مسار — or skip.
            </p>
            <input
              type="text"
              value={note}
              maxLength={240}
              placeholder="e.g. Keep calc blocks shorter…"
              onChange={(event) => setNote(event.target.value)}
              autoFocus
            />
            <div className="path-pulse-actions">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => setStep(1)}>
                Back
              </button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => void commitPulse()}>
                Save pulse
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="path-pulse-reshape">
            <p>
              {saved
                ? 'Pulse logged on this path. Want Masar to reshape tomorrow from how today landed?'
                : 'Ready to reshape tomorrow’s stations.'}
            </p>
            <div className="path-pulse-actions">
              <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>
                Keep as-is
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => void onReshape()}
              >
                Reshape tomorrow
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
