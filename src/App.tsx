import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AssistantRail } from './components/AssistantRail.tsx'
import { Logo } from './components/Icons.tsx'
import { ProfileDrawer } from './components/ProfileDrawer.tsx'
import { StationCard } from './components/StationCard.tsx'
import { useStageIntro } from './hooks/useMotion.ts'
import {
  chatAgent,
  checkIn,
  deleteTopic,
  fetchBootstrap,
  generatePlan,
  health,
  replanPath,
  saveProfile,
  saveTopic,
} from './lib/api.ts'
import { formatDay, formatDayLong, formatMinutes, todayISO } from './lib/format.ts'
import type { Bootstrap, ChatMessage, Plan } from './types.ts'

type MobilePane = 'path' | 'assistant'

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null)
  useStageIntro(stageRef)
  const today = todayISO()
  const [boot, setBoot] = useState<Bootstrap | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobilePane, setMobilePane] = useState<MobilePane>('path')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState(false)
  const [anthropic, setAnthropic] = useState(false)

  const reload = useCallback(async () => {
    const next = await fetchBootstrap()
    setBoot(next)
    return next
  }, [])

  useEffect(() => {
    void reload().catch((err) => setError(err instanceof Error ? err.message : 'Could not load Masar.'))
    void health().then((h) => setAnthropic(h.anthropic)).catch(() => setAnthropic(false))
  }, [reload])

  const student = boot?.student
  const plan = boot?.plan
  const stations = plan?.stations ?? []
  const todayStations = useMemo(
    () => stations.filter((station) => station.date === today),
    [stations, today],
  )
  const later = useMemo(() => {
    const map = new Map<string, typeof stations>()
    for (const station of stations) {
      if (station.date === today) continue
      const list = map.get(station.date) ?? []
      list.push(station)
      map.set(station.date, list)
    }
    return [...map.entries()]
  }, [stations, today])
  const openCount = stations.filter((station) => station.status === 'planned').length
  const doneCount = stations.filter((station) => station.status === 'done').length

  async function withBusy(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something failed.')
    } finally {
      setBusy(false)
    }
  }

  function applyPlan(next: Plan) {
    setBoot((current) => (current ? { ...current, plan: next } : current))
  }

  async function onGenerate() {
    await withBusy(async () => {
      const { plan: next } = await generatePlan()
      applyPlan(next)
      await reload()
    })
  }

  async function onReplan() {
    await withBusy(async () => {
      const { plan: next } = await replanPath()
      applyPlan(next)
      await reload()
    })
  }

  async function onCheck(stationId: string, status: 'done' | 'skipped' | 'planned') {
    await withBusy(async () => {
      const { plan: next } = await checkIn(stationId, status)
      applyPlan(next)
      await reload()
    })
  }

  async function onSend(text: string) {
    const user: ChatMessage = { id: crypto.randomUUID(), role: 'user', text }
    const history = [...messages, user]
    setMessages(history)
    setPending(true)
    try {
      const reply = await chatAgent(history.map((message) => ({ role: message.role, text: message.text })))
      setMessages([...history, { id: crypto.randomUUID(), role: 'assistant', text: reply.message }])
      if (reply.refresh) await reload()
    } catch (err) {
      setMessages([...history, {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: err instanceof Error ? err.message : 'Assistant failed.',
      }])
    } finally {
      setPending(false)
    }
  }

  if (!boot || !student) {
    return (
      <div className="app is-product boot-screen">
        <p className="eyebrow">Masar</p>
        <h1>{error || 'Laying out the path…'}</h1>
      </div>
    )
  }

  return (
    <div className="app is-product" ref={stageRef}>
      <header className="nav">
        <div className="nav-row">
          <div className="brand">
            <Logo />
            <div>
              <p className="brand-name">Masar</p>
              <p className="nav-sub">{student.name}'s study path</p>
            </div>
          </div>
          <div className="nav-actions">
            <button type="button" className="nav-link" onClick={() => setProfileOpen(true)}>Profile</button>
            <button type="button" className="btn-secondary btn-small" disabled={busy} onClick={() => void onReplan()}>
              Replan
            </button>
            <button type="button" className="btn-primary btn-small" disabled={busy} onClick={() => void onGenerate()}>
              Generate path
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-tabs" aria-label="Main">
        <button type="button" className={mobilePane === 'path' ? 'is-on' : ''} onClick={() => setMobilePane('path')}>Path</button>
        <button type="button" className={mobilePane === 'assistant' ? 'is-on' : ''} onClick={() => setMobilePane('assistant')}>Assistant</button>
      </nav>

      <main className="product" data-pane={mobilePane}>
        <section className="calendar path-panel">
          <div className="calendar-aura" aria-hidden="true" />
          <header className="calendar-head">
            <div className="calendar-title-block">
              <p className="eyebrow">Personalised planner + resources</p>
              <h1 className="title-mask">
                <span><span>{formatDayLong(today)}</span></span>
              </h1>
              <p className="path-lede">
                Timed stations from mastery, deadlines, and free evenings — each with curated reading, video, or practice from the catalog.
              </p>
            </div>
            <div className="path-stats">
              <span>{openCount} open</span>
              <span>{doneCount} done</span>
              <span>{boot.catalogCount} materials</span>
              <span>{formatMinutes(student.blockMinutes)} blocks</span>
            </div>
          </header>

          {error && <p className="banner">{error}</p>}

          {!plan ? (
            <div className="empty-path">
              <h2>No path yet</h2>
              <p className="quiet">
                Generate turns Maya’s topics into this week’s stations and attaches 1–3 catalog materials to each one. Works with the assistant off.
              </p>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => void onGenerate()}>
                Generate study path
              </button>
            </div>
          ) : (
            <>
              <div className="path-section">
                <h2 className="path-heading">Today’s stations</h2>
                {todayStations.length === 0 ? (
                  <p className="quiet">Nothing scheduled today. Check later days, or replan after a check-in.</p>
                ) : (
                  <div className="station-stack">
                    {todayStations.map((station, index) => (
                      <StationCard
                        key={station.id}
                        station={station}
                        featured={index === 0 && station.status === 'planned'}
                        onDone={(id) => void onCheck(id, 'done')}
                        onSkip={(id) => void onCheck(id, 'skipped')}
                        onReset={(id) => void onCheck(id, 'planned')}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="path-section">
                <h2 className="path-heading">Rest of the path</h2>
                {later.length === 0 ? (
                  <p className="quiet">The rest of the horizon is clear.</p>
                ) : (
                  later.map(([date, dayStations]) => (
                    <div key={date} className="day-path">
                      <h3>{formatDay(date)}</h3>
                      <div className="station-stack">
                        {dayStations.map((station) => (
                          <StationCard
                            key={station.id}
                            station={station}
                            onDone={(id) => void onCheck(id, 'done')}
                            onSkip={(id) => void onCheck(id, 'skipped')}
                            onReset={(id) => void onCheck(id, 'planned')}
                          />
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </section>

        <AssistantRail
          messages={messages}
          pending={pending}
          anthropic={anthropic}
          onSend={(text) => void onSend(text)}
        />
      </main>

      {profileOpen && (
        <ProfileDrawer
          student={student}
          onClose={() => setProfileOpen(false)}
          onSaveProfile={async (next) => {
            await saveProfile(next)
            // Availability / horizon changes rebuild stations server-side — reload full bootstrap.
            await reload()
          }}
          onSaveTopic={async (topic) => {
            const next = await saveTopic(topic)
            setBoot(next)
          }}
          onRemoveTopic={async (id) => {
            const next = await deleteTopic(id)
            setBoot(next)
          }}
        />
      )}
    </div>
  )
}
