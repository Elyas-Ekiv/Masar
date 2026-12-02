import { useMemo, useState, type FormEvent } from 'react'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts'
import { formatDay, formatMinutes, todayISO, weekdayName } from '../lib/format.ts'
import type { Student, Topic } from '../types.ts'
import { MicButton } from './MicButton.tsx'
import { Sheet } from './Sheet.tsx'

type SetupWalkthroughProps = {
  student: Student
  hasPlan: boolean
  mode?: 'onboard' | 'edit'
  onClose: () => void
  onSaveProfile: (next: { name: string; horizonDays: number; blockMinutes: number; availability: number[] }) => Promise<void>
  onSaveTopic: (topic: { id?: string; title: string; mastery: number; deadline: string; weight: number }) => Promise<void>
  onRemoveTopic: (id: string) => Promise<void>
  onBuildPath: () => Promise<void>
}

type Step = 'welcome' | 'topics' | 'time' | 'review'

const STEPS: { id: Step; label: string; blurb: string }[] = [
  { id: 'welcome', label: 'You', blurb: 'What should we call you on the path?' },
  { id: 'topics', label: 'Topics', blurb: 'What are you studying, and when is it due?' },
  { id: 'time', label: 'Free time', blurb: 'When can you actually sit down and study?' },
  { id: 'review', label: 'Build', blurb: 'Confirm, then Masar lays out timed stations.' },
]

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
  { id: 'weeknights', label: 'Weeknights', hint: 'Mon–Fri evenings', availability: [0, 90, 90, 90, 90, 60, 0] },
  { id: 'balanced', label: 'Balanced', hint: 'Nights + Saturday', availability: [0, 90, 90, 90, 90, 60, 150] },
  { id: 'weekend', label: 'Weekend push', hint: 'Light weekdays, big weekend', availability: [120, 45, 45, 45, 45, 45, 180] },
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

function readyLabel(mastery: number) {
  if (mastery < 35) return 'Just starting'
  if (mastery < 60) return 'Getting there'
  return 'Mostly ready'
}

function priorityLabel(weight: number) {
  if (weight >= 9) return 'Critical'
  if (weight >= 7) return 'Important'
  return 'Normal'
}

export function SetupWalkthrough({
  student,
  hasPlan,
  mode = 'edit',
  onClose,
  onSaveProfile,
  onSaveTopic,
  onRemoveTopic,
  onBuildPath,
}: SetupWalkthroughProps) {
  const today = todayISO()
  const startStep: Step = mode === 'onboard' ? 'welcome' : 'topics'
  const [step, setStep] = useState<Step>(startStep)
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

  const stepIndex = STEPS.findIndex((item) => item.id === step)
  const activePreset = useMemo(() => matchPreset(availability), [availability])
  const weeklyMinutes = availability.reduce((sum, n) => sum + n, 0)
  const canLeaveTopics = student.topics.length > 0
  const canLeaveTime = weeklyMinutes > 0

  async function persistProfile() {
    await onSaveProfile({ name, horizonDays, blockMinutes, availability })
  }

  async function goNext() {
    setNote('')
    setBusy(true)
    try {
      if (step === 'welcome') {
        if (!name.trim()) {
          setNote('Add a name to continue.')
          return
        }
        await persistProfile()
        setStep('topics')
        return
      }
      if (step === 'topics') {
        if (!canLeaveTopics) {
          setNote('Add at least one topic first.')
          return
        }
        setStep('time')
        return
      }
      if (step === 'time') {
        if (!canLeaveTime) {
          setNote('Pick some free evenings so Masar has time to place stations.')
          return
        }
        await persistProfile()
        setStep('review')
      }
    } finally {
      setBusy(false)
    }
  }

  function goBack() {
    setNote('')
    if (step === 'topics') setStep('welcome')
    else if (step === 'time') setStep('topics')
    else if (step === 'review') setStep('time')
  }

  async function addTopic(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() || !deadline) return
    setBusy(true)
    setNote('')
    try {
      const clean = title.trim()
      await onSaveTopic({ title: clean, mastery, deadline, weight })
      setNote(`Added “${clean}”. Add another, or continue.`)
      setTitle('')
      setDeadline(defaultDeadline())
      setMastery(45)
      setWeight(5)
    } finally {
      setBusy(false)
    }
  }

  async function finish() {
    setBusy(true)
    setNote('')
    try {
      await persistProfile()
      await onBuildPath()
      onClose()
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not build the path.')
    } finally {
      setBusy(false)
    }
  }

  const current = STEPS[stepIndex] ?? STEPS[0]

  return (
    <Sheet title={mode === 'onboard' ? 'Set up مسار' : 'Edit setup'} wide onClose={onClose}>
      <div className="walk-progress" aria-label="Setup progress">
        {STEPS.map((item, index) => {
          const state = index < stepIndex ? 'done' : index === stepIndex ? 'on' : ''
          return (
            <button
              key={item.id}
              type="button"
              className={`walk-step${state ? ` is-${state}` : ''}`}
              disabled={mode === 'onboard' && index > stepIndex}
              onClick={() => {
                if (mode === 'edit' || index <= stepIndex) setStep(item.id)
              }}
            >
              <span className="walk-step-num">{index + 1}</span>
              <span className="walk-step-label">{item.label}</span>
            </button>
          )
        })}
      </div>

      <header className="walk-head">
        <p className="eyebrow">Step {stepIndex + 1} of {STEPS.length}</p>
        <h3>{current?.label}</h3>
        <p className="setup-lede">{current?.blurb}</p>
      </header>

      {note && <p className="profile-note">{note}</p>}

      {step === 'welcome' && (
        <section className="setup-pane walk-pane">
          <div className="walk-hero-card">
            <p className="eyebrow">مسار · Masar</p>
            <p>
              We’ll turn your subjects, deadlines, and free evenings into a daily path —
              each block comes with curated reading, video, or practice.
            </p>
          </div>
          <label className="topic-main-field">
            Your name
            <div className="voice-field">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={nameSpeech.listening ? 'Listening…' : 'e.g. Maya'}
                required
                autoFocus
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
        </section>
      )}

      {step === 'topics' && (
        <section className="setup-pane walk-pane">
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
            <button className="btn-secondary" type="submit" disabled={busy || !title.trim()}>
              Add topic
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
                    {readyLabel(topic.mastery)}
                    {' · '}
                    {priorityLabel(topic.weight)}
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

      {step === 'time' && (
        <section className="setup-pane walk-pane">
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
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <p className="quiet">About {formatMinutes(weeklyMinutes)} free each week.</p>

          <button type="button" className="text-link" onClick={() => setShowFineTune((value) => !value)}>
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
        </section>
      )}

      {step === 'review' && (
        <section className="setup-pane walk-pane">
          <div className="walk-review">
            <div className="walk-review-card">
              <p className="chip-label">Student</p>
              <strong>{name.trim() || student.name}</strong>
            </div>
            <div className="walk-review-card">
              <p className="chip-label">Topics · {student.topics.length}</p>
              <ul>
                {student.topics.map((topic) => (
                  <li key={topic.id}>
                    <strong>{topic.title}</strong>
                    <span>{dueLabel(topic.deadline, today)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="walk-review-card">
              <p className="chip-label">Free time</p>
              <strong>{formatMinutes(weeklyMinutes)} / week</strong>
              <span className="quiet">
                {activePreset
                  ? WEEK_PRESETS.find((preset) => preset.id === activePreset)?.label
                  : 'Custom evenings'}
                {' · '}
                {blockMinutes}m sessions · {horizonDays}-day horizon
              </span>
            </div>
          </div>
          <p className="setup-lede">
            {hasPlan
              ? 'Rebuild the path with your latest topics and free evenings.'
              : 'Masar will place timed stations and attach 1–3 catalog materials to each one.'}
          </p>
        </section>
      )}

      <footer className="walk-nav">
        {step !== 'welcome' ? (
          <button type="button" className="btn-secondary" disabled={busy} onClick={goBack}>
            Back
          </button>
        ) : (
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>
            {mode === 'onboard' ? 'Skip for now' : 'Close'}
          </button>
        )}
        {step !== 'review' ? (
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void goNext()}>
            Continue
          </button>
        ) : (
          <button type="button" className="btn-primary" disabled={busy || !canLeaveTopics || !canLeaveTime} onClick={() => void finish()}>
            {hasPlan ? 'Rebuild my path' : 'Build my study path'}
          </button>
        )}
      </footer>
    </Sheet>
  )
}
