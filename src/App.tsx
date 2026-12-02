import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AssistantRail } from './components/AssistantRail.tsx'
import { DayStrip } from './components/DayStrip.tsx'
import { FocusRun } from './components/FocusRun.tsx'
import { Logo } from './components/Icons.tsx'
import { IntegrationsPanel } from './components/IntegrationsPanel.tsx'
import { NextUpHero } from './components/NextUpHero.tsx'
import { PathMap } from './components/PathMap.tsx'
import { PathPulse } from './components/PathPulse.tsx'
import { SetupWalkthrough } from './components/SetupWalkthrough.tsx'
import { StationCard } from './components/StationCard.tsx'
import { StationFork } from './components/StationFork.tsx'
import { TrailMemory } from './components/TrailMemory.tsx'
import { useStageIntro } from './hooks/useMotion.ts'
import {
  chatAgent,
  checkIn,
  deleteTopic,
  fetchBootstrap,
  generatePlan,
  health,
  releaseAndReplanPath,
  replanPath,
  saveProfile,
  savePulse,
  saveTopic,
} from './lib/api.ts'
import { formatDay, formatDayLong, formatMinutes, todayISO } from './lib/format.ts'
import type { AgentAttachment, ChatMessage, DayPulseFeel, Plan } from './types.ts'

type MobilePane = 'path' | 'assistant' | 'integrations'

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null)
  const todayRef = useRef<HTMLDivElement>(null)
  const dayRefs = useRef<Record<string, HTMLElement | null>>({})
  useStageIntro(stageRef)
  const today = todayISO()
  const [boot, setBoot] = useState<Awaited<ReturnType<typeof fetchBootstrap>> | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [setupMode, setSetupMode] = useState<'onboard' | 'edit'>('edit')
  const [mobilePane, setMobilePane] = useState<MobilePane>('path')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState(false)
  const [anthropic, setAnthropic] = useState(false)
  const [toast, setToast] = useState('')
  const [pulse, setPulse] = useState(false)
  const [focusStationId, setFocusStationId] = useState<string | null>(null)
  const [mapHighlightId, setMapHighlightId] = useState<string | null>(null)
  const [pulseOpen, setPulseOpen] = useState(false)
  const [finishedOpen, setFinishedOpen] = useState(false)
  const autoOnboardRef = useRef(false)
  const finishedTrayRef = useRef<HTMLDetailsElement>(null)

  const reload = useCallback(async () => {
    const next = await fetchBootstrap()
    setBoot(next)
    return next
  }, [])

  useEffect(() => {
    void reload()
      .then(async (next) => {
        // Demo-ready: if Maya already has topics but no plan, build the path automatically.
        if (!next.plan && next.student.topics.length > 0) {
          const { plan: built } = await generatePlan()
          setBoot({ ...next, plan: built })
          return
        }
        // True first-run only (no topics yet) opens the guided walkthrough.
        if (!autoOnboardRef.current && next.student.topics.length === 0) {
          autoOnboardRef.current = true
          setSetupMode('onboard')
          setSetupOpen(true)
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load Masar.'))
    void health().then((h) => setAnthropic(h.anthropic)).catch(() => setAnthropic(false))
  }, [reload])

  function openSetup(mode: 'onboard' | 'edit' = 'edit') {
    setSetupMode(mode)
    setSetupOpen(true)
  }

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(id)
  }, [toast])

  const student = boot?.student
  const plan = boot?.plan
  const stations = plan?.stations ?? []
  const todayStations = useMemo(
    () => stations.filter((station) => station.date === today),
    [stations, today],
  )
  const todayOpen = useMemo(
    () => todayStations.filter((station) => station.status === 'planned'),
    [todayStations],
  )
  const todayFinished = useMemo(
    () => todayStations.filter((station) => station.status !== 'planned'),
    [todayStations],
  )
  const later = useMemo(() => {
    const map = new Map<string, typeof stations>()
    for (const station of stations) {
      if (station.date <= today) continue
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
  const todayMinutesLeft = todayOpen.reduce((sum, station) => sum + station.minutes, 0)
  const weeklyMinutes = (student?.availability ?? []).reduce((sum, n) => sum + n, 0)
  const progress = stations.length === 0 ? 0 : Math.round((doneCount / stations.length) * 100)
  const nextUp = todayOpen[0] ?? overdue[0] ?? later.flatMap(([, list]) => list).find((s) => s.status === 'planned')
  const restToday = todayOpen.filter((station) => station.id !== nextUp?.id)
  const nextLaterDate = later[0]?.[0]
  const focusStation = focusStationId
    ? stations.find((station) => station.id === focusStationId) ?? null
    : null
  const pathActiveId = mapHighlightId ?? nextUp?.id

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
      setToast('Path built for the week.')
    })
  }

  async function onReplan() {
    await withBusy(async () => {
      const { plan: next } = await replanPath()
      applyPlan(next)
      await reload()
      setToast('Path replanned.')
    })
  }

  async function onReleaseFork() {
    await withBusy(async () => {
      const { plan: next } = await releaseAndReplanPath()
      applyPlan(next)
      await reload()
      setToast('Missed stops released · path reshaped ahead.')
    })
  }

  async function onSavePulse(feel: DayPulseFeel, note: string) {
    await withBusy(async () => {
      const { plan: next } = await savePulse(feel, note || undefined)
      applyPlan(next)
      setToast(`Pulse saved · today felt ${feel}.`)
    })
  }

  async function onPulseReshape() {
    await withBusy(async () => {
      const { plan: next } = await replanPath()
      applyPlan(next)
      await reload()
      setPulseOpen(false)
      setToast('Tomorrow reshaped from today’s pulse.')
    })
  }

  async function onCheck(stationId: string, status: 'done' | 'skipped' | 'planned') {
    const target = stations.find((station) => station.id === stationId)
    await withBusy(async () => {
      const { plan: next } = await checkIn(stationId, status)
      applyPlan(next)
      const refreshed = await reload()
      if (status === 'done' || status === 'skipped') {
        const left = refreshed.plan?.stations.filter((s) => s.status === 'planned' && s.date === today).length ?? 0
        setToast(
          status === 'done'
            ? `${target?.topic.title ?? 'Station'} checked off · ${left} left today`
            : `${target?.topic.title ?? 'Station'} skipped · ${left} left today`,
        )
        setPulse(true)
        window.setTimeout(() => setPulse(false), 700)
      }
    })
  }

  async function onSend(text: string, attachments?: AgentAttachment[]) {
    const user: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      text,
      attachments: attachments?.length ? attachments : undefined,
    }
    const history = [...messages, user]
    setMessages(history)
    setPending(true)
    try {
      const reply = await chatAgent(history.map((message) => ({
        role: message.role,
        text: message.text,
        // Only resend attachment payloads on the newest turn to keep history light.
        attachments: message.id === user.id ? message.attachments : undefined,
      })))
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

  function onSelectPathStation(stationId: string) {
    setMapHighlightId(stationId)
    const target = stations.find((station) => station.id === stationId)
    if (!target) return
    if (target.status === 'done' && target.date === today) {
      setFinishedOpen(true)
      window.setTimeout(() => {
        finishedTrayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        document.getElementById(`station-${stationId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 120)
      return
    }
    jumpToDay(target.date)
    window.setTimeout(() => {
      document.getElementById(`station-${stationId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 180)
  }

  function onTrailOpen(stationId: string) {
    const target = stations.find((station) => station.id === stationId)
    if (!target) return
    setMapHighlightId(stationId)
    if (target.date === today && target.status !== 'planned') {
      setFinishedOpen(true)
      todayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      window.setTimeout(() => {
        finishedTrayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        document.getElementById(`station-${stationId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 160)
      return
    }
    onSelectPathStation(stationId)
  }

  async function onFocusCheck(stationId: string, status: 'done' | 'skipped') {
    setFocusStationId(null)
    await onCheck(stationId, status)
  }

  function onForkCatchUp(stationId: string) {
    setMapHighlightId(stationId)
    setFocusStationId(stationId)
  }

  if (!boot || !student) {
    return (
      <div className="app is-product boot-screen">
        <p className="eyebrow">مسار · Masar</p>
        <h1>{error || 'Opening today’s path…'}</h1>
      </div>
    )
  }

  const overlayOpen = Boolean(focusStation) || pulseOpen || setupOpen

  return (
    <div className={`app is-product${overlayOpen ? ' is-overlay-open' : ''}`} ref={stageRef}>
      <header className="nav">
        <div className="nav-row">
          <div className="brand">
            <Logo />
            <div className="brand-copy">
              <p className="brand-name">
                <span className="brand-ar" lang="ar">مسار</span>
                <span className="brand-en">Masar</span>
              </p>
              <p className="nav-sub">Daily study path · {student.name}</p>
            </div>
          </div>
          <div className="nav-actions">
            <button type="button" className="nav-link is-desktop" onClick={() => setMobilePane('integrations')}>Integrations</button>
            <button type="button" className="nav-link" onClick={() => openSetup('edit')}>Setup</button>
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
        <button type="button" className={mobilePane === 'integrations' ? 'is-on' : ''} onClick={() => setMobilePane('integrations')}>Apps</button>
      </nav>

      <main className="product" data-pane={mobilePane}>
        <IntegrationsPanel onToast={setToast} />
        <section className="calendar path-panel">
          <div className="calendar-aura" aria-hidden="true" />
          <header className="calendar-head">
            <div className="calendar-title-block">
              <p className="eyebrow">Your path for the day</p>
              <h1 className="title-mask">
                <span><span>{formatDayLong(today)}</span></span>
              </h1>
              <p className="path-lede">
                Check stations off as you go. Materials sit on each block. Replan when life slips.
              </p>
            </div>
            <div className={`daily-pulse${pulse ? ' is-pulse' : ''}`} aria-label="Today’s progress">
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
                          ? 'Nothing timed for today.'
                          : 'Today is clear. Nice.'
                        : `${todayOpen.length} left today · ${formatMinutes(todayMinutesLeft)}`}
                    </p>
                    <p className="quiet">
                      {doneCount} done · {openCount} open · {skippedCount} skipped
                    </p>
                  </>
                ) : (
                  <p>Build this week’s path from your topics and free evenings.</p>
                )}
              </div>
            </div>
          </header>

          {error && <p className="banner">{error}</p>}

          {!plan ? (
            <div className="empty-path">
              <h2>Start today’s مسار</h2>
              <p className="quiet">
                A short walkthrough sets your name, topics, and free evenings — then Masar builds timed stations with materials.
              </p>
              {student.topics.length > 0 && (
                <div className="empty-topics">
                  {student.topics.map((topic) => (
                    <span key={topic.id}>{topic.title} · due {topic.deadline}</span>
                  ))}
                </div>
              )}
              <div className="empty-today-actions">
                <button type="button" className="btn-primary" disabled={busy} onClick={() => openSetup('onboard')}>
                  Start setup walkthrough
                </button>
                {student.topics.length > 0 && weeklyMinutes > 0 && (
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => void onGenerate()}>
                    Build with current setup
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <DayStrip today={today} stations={stations} onJump={jumpToDay} />

              <PathMap
                today={today}
                stations={stations}
                activeId={pathActiveId}
                onSelect={onSelectPathStation}
              />

              <TrailMemory stations={stations} onOpen={onTrailOpen} />

              {overdue.length > 0 && (
                <StationFork
                  overdue={overdue}
                  busy={busy}
                  onCatchUp={onForkCatchUp}
                  onRelease={() => void onReleaseFork()}
                />
              )}

              {nextUp && nextUp.date >= today && (
                <NextUpHero
                  station={nextUp}
                  today={today}
                  busy={busy}
                  leftToday={todayOpen.length}
                  onFocusRun={(id) => setFocusStationId(id)}
                  onDone={(id) => void onCheck(id, 'done')}
                  onSkip={(id) => void onCheck(id, 'skipped')}
                />
              )}

              <div className="close-day-row">
                <button
                  type="button"
                  className="btn-secondary btn-small close-day-btn"
                  disabled={busy}
                  onClick={() => setPulseOpen(true)}
                >
                  Close the day
                </button>
                {plan.pulse?.feel && (
                  <span className="quiet">
                    Last pulse · {plan.pulse.feel}
                    {plan.pulse.note ? ` · “${plan.pulse.note}”` : ''}
                  </span>
                )}
              </div>

              <div className="path-section" ref={todayRef}>
                <h2 className="path-heading">Today’s path</h2>
                {restToday.length > 0 && (
                  <p className="path-sub">After the hero — keep clearing stations in order.</p>
                )}
                {todayStations.length === 0 ? (
                  <div className="empty-today">
                    <p className="quiet">No stations today.</p>
                    <div className="empty-today-actions">
                      {nextLaterDate && (
                        <button type="button" className="btn-secondary btn-small" onClick={() => jumpToDay(nextLaterDate)}>
                          Jump to {formatDay(nextLaterDate)}
                        </button>
                      )}
                      {overdue.length > 0 && (
                        <button type="button" className="btn-secondary btn-small" disabled={busy} onClick={() => void onReplan()}>
                          Replan missed work
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {restToday.length > 0 && (
                      <div className="station-stack">
                        {restToday.map((station, index) => (
                          <StationCard
                            key={station.id}
                            station={station}
                            today={today}
                            step={index + 2}
                            onDone={(id) => void onCheck(id, 'done')}
                            onSkip={(id) => void onCheck(id, 'skipped')}
                            onReset={(id) => void onCheck(id, 'planned')}
                            onFocusRun={(id) => setFocusStationId(id)}
                          />
                        ))}
                      </div>
                    )}
                    {restToday.length === 0 && todayOpen.length <= 1 && todayFinished.length === 0 && (
                      <p className="quiet">One station left — the hero above is your whole path today.</p>
                    )}
                    {todayFinished.length > 0 && (
                      <details
                        className="finished-tray"
                        ref={finishedTrayRef}
                        open={finishedOpen}
                        onToggle={(event) => setFinishedOpen(event.currentTarget.open)}
                      >
                        <summary>
                          <span>Cleared today</span>
                          <em>{todayFinished.length}</em>
                        </summary>
                        <div className="station-stack">
                          {todayFinished.map((station) => (
                            <StationCard
                              key={station.id}
                              station={station}
                              today={today}
                              onDone={(id) => void onCheck(id, 'done')}
                              onSkip={(id) => void onCheck(id, 'skipped')}
                              onReset={(id) => void onCheck(id, 'planned')}
                            />
                          ))}
                        </div>
                      </details>
                    )}
                  </>
                )}
              </div>

              <div className="path-section">
                <h2 className="path-heading">Ahead on the path</h2>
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
                            today={today}
                            onDone={(id) => void onCheck(id, 'done')}
                            onSkip={(id) => void onCheck(id, 'skipped')}
                            onReset={(id) => void onCheck(id, 'planned')}
                            onFocusRun={station.status === 'planned' ? (id) => setFocusStationId(id) : undefined}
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
          onSend={(text, attachments) => void onSend(text, attachments)}
        />
      </main>

      <div className="mobile-sticky" aria-label="Quick actions">
        <span>{todayOpen.length > 0 ? `${todayOpen.length} left · ${formatMinutes(todayMinutesLeft)}` : 'Today clear'}</span>
        <button
          type="button"
          className="btn-primary btn-small"
          disabled={busy || !nextUp}
          onClick={() => nextUp && void onCheck(nextUp.id, 'done')}
        >
          Done
        </button>
        <button type="button" className="btn-secondary btn-small" onClick={() => setMobilePane('assistant')}>
          Ask
        </button>
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}

      {focusStation && (
        <FocusRun
          station={focusStation}
          today={today}
          onDone={(id) => void onFocusCheck(id, 'done')}
          onSkip={(id) => void onFocusCheck(id, 'skipped')}
          onClose={() => setFocusStationId(null)}
        />
      )}

      <PathPulse
        open={pulseOpen}
        busy={busy}
        lastPulse={plan?.pulse}
        onClose={() => setPulseOpen(false)}
        onSave={onSavePulse}
        onReshape={onPulseReshape}
      />

      {setupOpen && (
        <SetupWalkthrough
          student={student}
          hasPlan={Boolean(plan)}
          mode={setupMode}
          onClose={() => setSetupOpen(false)}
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
          onBuildPath={async () => {
            const { plan: next } = await generatePlan()
            applyPlan(next)
            await reload()
            setToast('Path built — today’s stations are ready.')
            setPulse(true)
            window.setTimeout(() => setPulse(false), 700)
          }}
        />
      )}
    </div>
  )
}
