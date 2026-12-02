import { formatMinutes } from '../lib/dates.ts'
import { IconMinus, IconPlus } from './Icons.tsx'

const ORDER = [1, 2, 3, 4, 5, 6, 0]
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

type AvailabilityBarProps = {
  availability: number[]
  onChange: (index: number, minutes: number) => void
}

export function AvailabilityBar({ availability, onChange }: AvailabilityBarProps) {
  return (
    <section className="availability" aria-label="Weekly study time">
      <div className="day-steps">
        {ORDER.map((index) => {
          const minutes = availability[index] ?? 0
          const name = NAMES[index] ?? ''
          return (
            <div className="day-step" key={index}>
              <span>{name}</span>
              <div className="stepper">
                <button
                  type="button"
                  aria-label={`Remove 15 minutes from ${name}`}
                  disabled={minutes === 0}
                  onClick={() => onChange(index, minutes - 15)}
                >
                  <IconMinus />
                </button>
                <strong>{minutes === 0 ? 'Off' : formatMinutes(minutes)}</strong>
                <button
                  type="button"
                  aria-label={`Add 15 minutes to ${name}`}
                  disabled={minutes >= 8 * 60}
                  onClick={() => onChange(index, minutes + 15)}
                >
                  <IconPlus />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
