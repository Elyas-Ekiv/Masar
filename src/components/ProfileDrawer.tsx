import { useMemo, useState, type FormEvent } from 'react'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts'
import { formatDay, formatMinutes, todayISO, weekdayName } from '../lib/format.ts'
import type { Student, Topic } from '../types.ts'
import { MicButton } from './MicButton.tsx'
import { Sheet } from './Sheet.tsx'

type ProfileDrawerProps = {
  student: Student
  onClose: () => void
  onSaveProfile: (next: { name: string; horizonDays: number; blockMinutes: number; availability: number[] }) => Promise<void>
  onSaveTopic: (topic: { id?: string; title: string; mastery: number; deadline: string; weight: number }) => Promise<void>
  onRemoveTopic: (id: string) => Promise<void>
}

type Tab = 'topics' | 'time' | 'you'

const EVENING_PRESETS = [
  { label: 'Off', minutes: 0 },
  { label: '45m', minutes: 45 },
  { label: '1.5h', minutes: 90 },
  { label: '2.5h', minutes: 150 },
] as const

const READY_LEVELS = [
  { label: 'Just starting', mastery: 20 },
  { label: 'Getting there', mastery: 45 },
  { label: 'Mostly ready', mastery: 70 },
] as const

const IMPORTANCE = [
  { label: 'Normal', weight: 5 },
  { label: 'Important', weight: 8 },
  { label: 'Critical', weight: 10 },
] as const

const WEEK_PRESETS: { id: string; label: string; hint: string; availability: number[] }[] = [
  {
    id: 'weeknights',
    label: 'Weeknights',
    hint: 'Mon–Fri evenings',
    availability: [0, 90, 90, 90, 90, 60, 0],
  },
  {
    id: 'balanced',
    label: 'Balanced',
    hint: 'Nights + Saturday',
    availability: [0, 90, 90, 90, 90, 60, 150],
  },
  {
    id: 'weekend',
    label: 'Weekend push',
    hint: 'Light week, heavy Sat/Sun',
    availability: [120, 45, 45, 45, 45, 45, 180],
  },
]

function defaultDeadline(): string {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dueLabel(deadline: string, today: string): string {
  if (deadline < today) return `Overdue · ${formatDay(deadline)}`
  if (deadline === today) return 'Due today'
  const [y, m, d] = deadline.split('-').map(Number)
  const due = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const days = Math.round((due.getTime() - now.getTime()) / 86_400_000)
  if (days === 1) return 'Due tomorrow'
  if (days <= 7) return `Due in ${days} days`
  return `Due ${formatDay(deadline)}`
}

function matchPreset(availability: number[]): string | null {
  for (const preset of WEEK_PRESETS) {
    if (preset.availability.every((v, i) => v === availability[i])) return preset.id
  }
  return null
}

export function ProfileDrawer({ student, onClose, onSaveProfile, onSaveTopic, onRemoveTopic }: ProfileDrawerProps) {
  const today = todayISO()
  const [tab, setTab] = useState<Tab>('topics')
  const [name, setName] = useState(student.name)
  const [horizonDays, setHorizonDays] = useState(student.horizonDays)
  const [blockMinutes, setBlockMinutes] = useState(student.blockMinutes)
  const [availability, setAvailability] = useState(student.availability)
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState(defaultDeadline)
  const [mastery, setMastery] = useState(45)
  const [weight, setWeight] = useState(5)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [showFineTune, setShowFineTune] = useState(false)
  const topicSpeech = useSpeechRecognition({
    onFinal: (transcript) => setTitle(transcript.replace(/\.$/, '').trim()),
  })
  const nameSpeech = useSpeechRecognition({
    onFinal: (transcript) => setName(transcript.replace(/\.$/, '').trim()),
  })

  const activePreset = useMemo(() => matchPreset(availability), [availability])
  const weeklyMinutes = availability.reduce((sum, n) => sum + n, 0)

  async function saveSchedule() {
    setBusy(true)
    setNote('')
    try {
      await onSaveProfile({ name, horizonDays, blockMinutes, availability })
      setNote('Schedule saved — path updated to match your free time.')
    } finally {
      setBusy(false)
    }
  }

  async function saveYou(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNote('')
    try {
      await onSaveProfile({ name, horizonDays, blockMinutes, availability })
      setNote('Saved.')
    } finally {
      setBusy(false)
    }
  }

  async function addTopic(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() || !deadline) return
    setBusy(true)
    setNote('')
    try {
      const clean = title.trim()
      await onSaveTopic({ title: clean, mastery, deadline, weight })
      setNote(`“${clean}” is on your path.`)
      setTitle('')
      setDeadline(defaultDeadline())
      setMastery(45)
      setWeight(5)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet title="Your setup" wide onClose={onClose}>
      <div className="setup-tabs" role="tablist" aria-label="Setup">
        <button type="button" role="tab" aria-selected={tab === 'topics'} className={tab === 'topics' ? 'is-on' : ''} onClick={() => setTab('topics')}>
          Topics
        </button>
        <button type="button" role="tab" aria-selected={tab === 'time'} className={tab === 'time' ? 'is-on' : ''} onClick={() => setTab('time')}>
          Free time
        </button>
        <button type="button" role="tab" aria-selected={tab === 'you'} className={tab === 'you' ? 'is-on' : ''} onClick={() => setTab('you')}>
          You
        </button>
      </div>

      {note && <p className="profile-note">{note}</p>}

      {tab === 'topics' && (
        <section className="setup-pane">
          <p className="setup-lede">What are you studying? Add a subject and due date — Masar handles the rest.</p>

          <form className="topic-quick-form" onSubmit={(event) => void addTopic(event)}>
            <label className="topic-main-field">
              Subject
              <div className="voice-field">
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={topicSpeech.listening ? 'Listening…' : 'e.g. Organic chemistry'}
                  required
                  autoFocus
                />
                <MicButton
                  supported={topicSpeech.supported}
                  listening={topicSpeech.listening}
                  disabled={busy}
                  label="Speak subject"
                  onClick={topicSpeech.toggle}
                />
              </div>
              {topicSpeech.error && <span className="mic-error">{topicSpeech.error}</span>}
            </label>
            <label className="topic-main-field">
              Due date
              <input type="date" value={deadline} min={today} onChange={(event) => setDeadline(event.target.value)} required />
            </label>

            <div className="chip-row">
              <span className="chip-label">How ready?</span>
              {READY_LEVELS.map((level) => (
                <button
                  key={level.label}
                  type="button"
                  className={`chip${mastery === level.mastery ? ' is-on' : ''}`}
                  onClick={() => setMastery(level.mastery)}
                >
                  {level.label}
                </button>
              ))}
            </div>

            <div className="chip-row">
              <span className="chip-label">Priority</span>
              {IMPORTANCE.map((level) => (
                <button
                  key={level.label}
                  type="button"
                  className={`chip${weight === level.weight ? ' is-on' : ''}`}
                  onClick={() => setWeight(level.weight)}
                >
                  {level.label}
                </button>
              ))}
            </div>

            <button className="btn-primary" type="submit" disabled={busy || !title.trim()}>
              Add to path
            </button>
          </form>

          <ul className="topic-edit-list">
            {student.topics.length === 0 && (
              <li className="topic-empty">No topics yet — add your first subject above.</li>
            )}
            {student.topics.map((topic: Topic) => (
              <li key={topic.id}>
                <div>
                  <strong>{topic.title}</strong>
                  <span>
                    {dueLabel(topic.deadline, today)}
                    {' · '}
                    {topic.mastery < 35 ? 'Just starting' : topic.mastery < 60 ? 'Getting there' : 'Mostly ready'}
                    {' · '}
                    {topic.weight >= 9 ? 'Critical' : topic.weight >= 7 ? 'Important' : 'Normal'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={busy}
                  onClick={() => {
                    void (async () => {
                      setBusy(true)
                      setNote('')
                      try {
                        await onRemoveTopic(topic.id)
                        setNote(`Removed “${topic.title}”.`)
                      } finally {
                        setBusy(false)
                      }
                    })()
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'time' && (
        <section className="setup-pane">
          <p className="setup-lede">When can you study? Pick a week shape, then tweak a day if you need to.</p>

          <div className="preset-grid">
            {WEEK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`preset-card${activePreset === preset.id ? ' is-on' : ''}`}
                onClick={() => setAvailability([...preset.availability])}
              >
                <strong>{preset.label}</strong>
                <span>{preset.hint}</span>
              </button>
            ))}
          </div>

          <div className="day-avail-grid">
            {availability.map((minutes, index) => (
              <div key={index} className={`day-avail${minutes > 0 ? ' is-active' : ''}`}>
                <span className="day-avail-name">{weekdayName(index).slice(0, 3)}</span>
                <div className="day-avail-presets">
                  {EVENING_PRESETS.map((preset) => (
                    <button
                      key={preset.minutes}
                      type="button"
                      className={minutes === preset.minutes ? 'is-on' : ''}
                      onClick={() => {
                        setAvailability((current) => current.map((item, i) => (i === index ? preset.minutes : item)))
                        setShowFineTune(true)
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <p className="quiet">About {formatMinutes(weeklyMinutes)} / week across free evenings.</p>

          <button
            type="button"
            className="text-link"
            onClick={() => setShowFineTune((value) => !value)}
          >
            {showFineTune ? 'Hide session length' : 'Session length & planning window'}
          </button>

          {showFineTune && (
            <div className="fine-tune">
              <div className="chip-row">
                <span className="chip-label">Session</span>
                {[30, 45, 60, 90].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`chip${blockMinutes === value ? ' is-on' : ''}`}
                    onClick={() => setBlockMinutes(value)}
                  >
                    {value}m
                  </button>
                ))}
              </div>
              <div className="chip-row">
                <span className="chip-label">Plan ahead</span>
                {[5, 7, 10, 14].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`chip${horizonDays === value ? ' is-on' : ''}`}
                    onClick={() => setHorizonDays(value)}
                  >
                    {value} days
                  </button>
                ))}
              </div>
            </div>
          )}

          <button type="button" className="btn-primary" disabled={busy} onClick={() => void saveSchedule()}>
            Save free time
          </button>
        </section>
      )}

      {tab === 'you' && (
        <section className="setup-pane">
          <p className="setup-lede">Just your name for the daily path. Everything else lives under Topics and Free time.</p>
          <form className="profile-form" onSubmit={(event) => void saveYou(event)}>
            <label>
              Name
              <div className="voice-field">
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={nameSpeech.listening ? 'Listening…' : 'Your name'}
                  required
                />
                <MicButton
                  supported={nameSpeech.supported}
                  listening={nameSpeech.listening}
                  disabled={busy}
                  label="Speak name"
                  onClick={nameSpeech.toggle}
                />
              </div>
              {nameSpeech.error && <span className="mic-error">{nameSpeech.error}</span>}
            </label>
            <button className="btn-primary" type="submit" disabled={busy}>Save</button>
          </form>
        </section>
      )}
    </Sheet>
  )
}
