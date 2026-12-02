import { useState, type FormEvent } from 'react'
import { weekdayName } from '../lib/format.ts'
import type { Student, Topic } from '../types.ts'
import { Sheet } from './Sheet.tsx'

type ProfileDrawerProps = {
  student: Student
  onClose: () => void
  onSaveProfile: (next: { name: string; horizonDays: number; blockMinutes: number; availability: number[] }) => Promise<void>
  onSaveTopic: (topic: { id?: string; title: string; mastery: number; deadline: string; weight: number }) => Promise<void>
  onRemoveTopic: (id: string) => Promise<void>
}

export function ProfileDrawer({ student, onClose, onSaveProfile, onSaveTopic, onRemoveTopic }: ProfileDrawerProps) {
  const [name, setName] = useState(student.name)
  const [horizonDays, setHorizonDays] = useState(student.horizonDays)
  const [blockMinutes, setBlockMinutes] = useState(student.blockMinutes)
  const [availability, setAvailability] = useState(student.availability)
  const [title, setTitle] = useState('')
  const [mastery, setMastery] = useState(40)
  const [deadline, setDeadline] = useState(student.topics[0]?.deadline ?? '')
  const [weight, setWeight] = useState(5)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  async function saveProfile(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNote('')
    try {
      await onSaveProfile({ name, horizonDays, blockMinutes, availability })
      setNote('Profile saved. If a path exists, stations were rebuilt from your free evenings.')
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
      await onSaveTopic({ title, mastery, deadline, weight })
      setNote(`“${title.trim()}” saved and placed on the study path.`)
      setTitle('')
      setMastery(40)
      setWeight(5)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet title="Student profile" wide onClose={onClose}>
      <form className="profile-form" onSubmit={(event) => void saveProfile(event)}>
        <label>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <div className="composer-row">
          <label>
            Horizon (days)
            <input type="number" min={3} max={21} value={horizonDays} onChange={(event) => setHorizonDays(Number(event.target.value))} />
          </label>
          <label>
            Block length (min)
            <input type="number" min={25} max={120} step={5} value={blockMinutes} onChange={(event) => setBlockMinutes(Number(event.target.value))} />
          </label>
        </div>
        <fieldset className="availability-field">
          <legend>Free evenings / study windows</legend>
          {availability.map((minutes, index) => (
            <label key={index} className="avail-row">
              <span>{weekdayName(index)}</span>
              <input
                type="number"
                min={0}
                max={480}
                step={15}
                value={minutes}
                onChange={(event) => {
                  const value = Number(event.target.value)
                  setAvailability((current) => current.map((item, i) => (i === index ? value : item)))
                }}
              />
            </label>
          ))}
        </fieldset>
        <button className="btn-primary" type="submit" disabled={busy}>Save profile</button>
      </form>

      {note && <p className="quiet profile-note">{note}</p>}

      <section className="section">
        <h3 className="kicker">Topics</h3>
        <ul className="topic-edit-list">
          {student.topics.map((topic: Topic) => (
            <li key={topic.id}>
              <div>
                <strong>{topic.title}</strong>
                <span>Mastery {topic.mastery}% · due {topic.deadline} · weight {topic.weight}</span>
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
                      setNote(`Removed “${topic.title}” and rebuilt the path.`)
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
        <form className="link-form" onSubmit={(event) => void addTopic(event)}>
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Topic title" required />
          <div className="composer-row">
            <label>
              Mastery
              <input type="number" min={0} max={100} value={mastery} onChange={(event) => setMastery(Number(event.target.value))} />
            </label>
            <label>
              Due
              <input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} required />
            </label>
            <label>
              Weight
              <input type="number" min={1} max={10} value={weight} onChange={(event) => setWeight(Number(event.target.value))} />
            </label>
          </div>
          <button className="btn-secondary" type="submit" disabled={busy}>Add topic</button>
        </form>
      </section>
    </Sheet>
  )
}
