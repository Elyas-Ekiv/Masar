import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AssistantRail } from './components/AssistantRail.tsx'
import { DayStrip } from './components/DayStrip.tsx'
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
  const todayRef = useRef<HTMLDivElement>(null)
  const dayRefs = useRef<Record<string, HTMLElement | null>>({})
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
      if (station.date < today) continue
      const list = map.get(station.date) ?? []
      list.push(station)
      map.set(station.date, list)
    }
    return [...map.entries()]
  }, [stations, today])
  const overdue = useMemo(
    () => stations.filter((station) => station.date < today && station.status === 'planned'),
    [stations, today],
  )
  const openCount = stations.filter((station) => station.status === 'planned').length
  const doneCount = stations.filter((station) => station.status === 'done').length
  const skippedCount = stations.filter((station) => station.status === 'skipped').length
  const todayOpen = todayStations.filter((station) => station.status === 'planned')
  const todayDone = todayStations.filter((station) => station.status === 'done').length
  const todayMinutesLeft = todayOpen.reduce((sum, station) => sum + station.minutes, 0)
  const progress = stations.length === 0 ? 0 : Math.round((doneCount / stations.length) * 100)
  const nextUp = todayOpen[0] ?? overdue[0] ?? later.flatMap(([, list]) => list).find((s) => s.status === 'planned')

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
      setMessages([...history, {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: reply.message,
        cards: reply.cards,
      }])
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

  function jumpToDay(date: string) {
    if (date === today) {
      todayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    dayRefs.current[date]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (!boot || !student) {
    return (
      <div className="app is-product boot-screen">
        <p className="eyebrow">مسار · Masar</p>
        <h1>{error || 'Opening today’s path…'}</h1>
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
              <p className="brand-name">
                <span className="brand-ar" lang="ar">مسار</span>
                <span className="brand-en">Masar</span>
              </p>
              <p className="nav-sub">Daily study path · {student.name}</p>
            </div>
          </div>
          <div className="nav-actions">
            <button type="button" className="nav-link" onClick={() => setProfileOpen(true)}>Setup</button>
            <button type="button" className="btn-secondary btn-small" disabled={busy || !plan} onClick={() => void onReplan()}>
              Replan
            </button>
            <button type="button" className="btn-primary btn-small" disabled={busy} onClick={() => void onGenerate()}>
              {plan ? 'Refresh path' : 'Build path'}
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-tabs" aria-label="Main">
        <button type="button" className={mobilePane === 'path' ? 'is-on' : ''} onClick={() => setMobilePane('path')}>Today</button>
        <button type="button" className={mobilePane === 'assistant' ? 'is-on' : ''} onClick={() => setMobilePane('assistant')}>Assistant</button>
      </nav>

      <main className="product" data-pane={mobilePane}>
        <section className="calendar path-panel">
          <div className="calendar-aura" aria-hidden="true" />
          <header className="calendar-head">
            <div className="calendar-title-block">
              <p className="eyebrow">Your path for the day</p>
              <h1 className="title-mask">
                <span><span>{formatDayLong(today)}</span></span>
              </h1>
              <p className="path-lede">
                Track what’s left, check stations off as you go, and open the reading, video, or practice attached to each block.
                When life slips, replan — the path redistributes remaining work.
              </p>
            </div>
            <div className="daily-pulse" aria-label="Today’s progress">
              <div className="pulse-ring" style={{ '--progress': `${progress}%` } as CSSProperties}>
                <strong>{progress}%</strong>
                <span>week</span>
              </div>
              <div className="pulse-copy">
                {plan ? (
                  <>
                    <p>
                      {todayOpen.length === 0
                        ? todayStations.length === 0
                          ? 'Nothing timed for today — peek ahead or replan missed work.'
                          : 'Today’s stations are clear. Nice.'
                        : `${todayOpen.length} left today · ${formatMinutes(todayMinutesLeft)}`}
                    </p>
                    <p className="quiet">
                      {doneCount} done · {openCount} open · {skippedCount} skipped
                      {todayDone > 0 ? ` · ${todayDone} finished today` : ''}
                    </p>
                    {nextUp && (
                      <p className="next-up">
                        Next up: <strong>{nextUp.topic.title}</strong> ({formatMinutes(nextUp.minutes)})
                      </p>
                    )}
                  </>
                ) : (
                  <p>Build this week’s path from your topics, deadlines, and free evenings.</p>
                )}
              </div>
            </div>
          </header>

          {error && <p className="banner">{error}</p>}

          {!plan ? (
            <div className="empty-path">
              <h2>Start today’s مسار</h2>
              <p className="quiet">
                Masar turns your topics into timed stations and attaches curated materials to each one.
                Open it daily to check in, skip what you can’t do, and replan when the week shifts.
              </p>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => void onGenerate()}>
                Build my study path
              </button>
            </div>
          ) : (
            <>
              <DayStrip today={today} stations={stations} onJump={jumpToDay} />

              {overdue.length > 0 && (
                <div className="path-section is-overdue">
                  <h2 className="path-heading">Still open from earlier</h2>
                  <p className="quiet">Mark done, skip, or hit Replan to fold these into free evenings ahead.</p>
                  <div className="station-stack">
                    {overdue.map((station) => (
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
              )}

              <div className="path-section" ref={todayRef}>
                <h2 className="path-heading">Today · do these</h2>
                {todayStations.length === 0 ? (
                  <p className="quiet">No stations today. Use the week strip to jump ahead, or replan if you skipped earlier.</p>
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
                <h2 className="path-heading">Coming up</h2>
                {later.length === 0 ? (
                  <p className="quiet">The rest of your horizon is clear.</p>
                ) : (
                  later.map(([date, dayStations]) => (
                    <div
                      key={date}
                      className="day-path"
                      ref={(node) => {
                        dayRefs.current[date] = node
                      }}
                    >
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
