import { useEffect, useMemo, useRef, useState } from 'react'
import { AgentChat } from './components/AgentChat.tsx'
import { CalendarBoard } from './components/CalendarBoard.tsx'
import { ConnectSheet } from './components/ConnectSheet.tsx'
import { Logo } from './components/Icons.tsx'
import { ResourcePanel } from './components/ResourcePanel.tsx'
import { Sheet } from './components/Sheet.tsx'
import { TopicComposer } from './components/TopicComposer.tsx'
import { useStageIntro } from './hooks/useMotion.ts'
import { agentHealth, sendAgent } from './lib/agent.ts'
import { setOutlookClientId } from './lib/outlook.ts'
import { todayISO } from './lib/dates.ts'
import { applyMutations } from './lib/mutations.ts'
import { buildPlan, topicSnapshot } from './lib/planner.ts'
import { DEFAULT_AVAILABILITY, loadState, sampleState, saveState } from './lib/storage.ts'
import { clampWeight, priorityFromWeight } from './lib/weight.ts'
import type { CalendarEvent, ChatMessage, McpServer, PinnedResource, Priority, ResourceHit, StudyLog, Topic } from './types.ts'

type SheetName = 'topic' | 'compose' | 'connect' | 'more' | null
type CalMode = 'month' | 'week'
type MobilePane = 'calendar' | 'agent'

export default function App() {
  const today = todayISO()
  const stageRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  useStageIntro(stageRef)
  const [stored] = useState(() => loadState())
  const [topics, setTopics] = useState<Topic[]>(() => stored?.topics ?? [])
  const [logs, setLogs] = useState<StudyLog[]>(() => stored?.logs ?? [])
  const [pins, setPins] = useState<PinnedResource[]>(() => stored?.pins ?? [])
  const [availability, setAvailability] = useState<number[]>(() => stored?.availability ?? [...DEFAULT_AVAILABILITY])
  const [events, setEvents] = useState<CalendarEvent[]>(() => stored?.events ?? [])
  const [mcpServers, setMcpServers] = useState<McpServer[]>(() => stored?.mcpServers ?? [])
  const [selectedId, setSelectedId] = useState<string | null>(() => stored?.selectedTopicId ?? null)
  const [weekOffset, setWeekOffset] = useState(0)
  const [cursor, setCursor] = useState(today)
  const [mode, setMode] = useState<CalMode>('month')
  const [sheet, setSheet] = useState<SheetName>(null)
  const [mobilePane, setMobilePane] = useState<MobilePane>('calendar')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState(false)
  const [anthropic, setAnthropic] = useState(false)

  useEffect(() => {
    saveState({ topics, logs, pins, availability, selectedTopicId: selectedId, events, mcpServers })
  }, [topics, logs, pins, availability, selectedId, events, mcpServers])

  useEffect(() => {
    void agentHealth().then((health) => {
      setAnthropic(health.anthropic)
      if (health.outlookClientId) setOutlookClientId(health.outlookClientId)
    })
  }, [])

  const plan = useMemo(
    () => buildPlan(topics, logs, availability, today, events),
    [topics, logs, availability, today, events],
  )
  const selected = topics.find((topic) => topic.id === selectedId) ?? null
  const selectedSnap = selected ? topicSnapshot(selected, logs, plan.sessions, plan.risks) : null
  const snapshot = {
    topics, logs, pins, availability, selectedTopicId: selectedId, events, mcpServers,
  }

  useEffect(() => {
    document.title = selected && sheet === 'topic' ? `${selected.title} · Masar` : 'Masar'
  }, [selected, sheet])

  useEffect(() => {
    if (!sheet) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheet(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  function persist(next: typeof snapshot) {
    setTopics(next.topics)
    setLogs(next.logs)
    setPins(next.pins)
    setAvailability(next.availability)
    setEvents(next.events)
    setMcpServers(next.mcpServers)
    setSelectedId(next.selectedTopicId)
  }

  function addTopic(input: { title: string; deadline: string; estimatedMinutes: number; priority: Priority; weight: number }) {
    const weight = clampWeight(input.weight)
    const topic: Topic = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      title: input.title,
      deadline: input.deadline,
      estimatedMinutes: input.estimatedMinutes,
      weight,
      priority: priorityFromWeight(weight),
    }
    setTopics((current) => [...current, topic])
    setSelectedId(topic.id)
    setSheet('topic')
  }

  function updateTopic(next: Topic) {
    setTopics((current) => current.map((topic) => (topic.id === next.id ? next : topic)))
  }

  function removeTopic(id: string) {
    setTopics((current) => current.filter((topic) => topic.id !== id))
    setLogs((current) => current.filter((log) => log.topicId !== id))
    setPins((current) => current.filter((pin) => pin.topicId !== id))
    setSelectedId((current) => (current === id ? null : current))
    setSheet(null)
  }

  function togglePin(topicId: string, hit: ResourceHit) {
    setPins((current) => {
      const existing = current.find((pin) => pin.topicId === topicId && pin.url === hit.url)
      if (existing) return current.filter((pin) => pin.id !== existing.id)
      return [...current, {
        id: crypto.randomUUID(),
        topicId,
        title: hit.title,
        kind: hit.kind,
        url: hit.url,
        source: hit.source,
        by: hit.by,
        cover: hit.cover,
      }]
    })
  }

  function openTopic(id: string) {
    setSelectedId(id)
    setSheet('topic')
  }

  function openAgent() {
    setMobilePane('agent')
  }

  function loadSample() {
    if (topics.length > 0 && !window.confirm('Replace this calendar with the example?')) return
    const next = sampleState(today)
    persist(next)
    setWeekOffset(0)
    setCursor(today)
    setSheet(null)
  }

  async function onSend(text: string) {
    const user: ChatMessage = { id: crypto.randomUUID(), role: 'user', text }
    const history = [...messages, user]
    setMessages(history)
    setPending(true)
    try {
      const reply = await sendAgent(
        history.map((message) => ({ role: message.role, text: message.text })),
        snapshot,
        today,
      )
      persist(applyMutations(snapshot, reply.mutations, today))
      setMessages([...history, { id: crypto.randomUUID(), role: 'assistant', text: reply.message }])
    } catch (error) {
      setMessages([...history, {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: error instanceof Error ? error.message : 'I could not update the calendar.',
      }])
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="app is-product" ref={stageRef}>
      <header className="nav">
        <div className="nav-row">
          <div className="brand">
            <Logo />
            <p className="brand-name">Masar</p>
          </div>
          <div className="mode-toggle" role="tablist" aria-label="Calendar">
            <button type="button" className={mode === 'month' ? 'is-on' : ''} onClick={() => setMode('month')}>Month</button>
            <button type="button" className={mode === 'week' ? 'is-on' : ''} onClick={() => setMode('week')}>Week</button>
          </div>
          <div className="nav-actions">
            <button type="button" className="nav-link is-desktop" onClick={() => setSheet('connect')}>Outlook & MCP</button>
            <button type="button" className="nav-link is-desktop" onClick={loadSample}>Example</button>
            <button type="button" className="nav-link is-mobile" onClick={() => setSheet('more')}>More</button>
            <button type="button" className="btn-primary btn-small" onClick={() => setSheet('compose')}>New topic</button>
          </div>
        </div>
      </header>

      <nav className="mobile-tabs" aria-label="Main">
        <button
          type="button"
          className={mobilePane === 'calendar' ? 'is-on' : ''}
          onClick={() => setMobilePane('calendar')}
        >
          Calendar
        </button>
        <button
          type="button"
          className={mobilePane === 'agent' ? 'is-on' : ''}
          onClick={openAgent}
        >
          Agent
        </button>
      </nav>

      <main className="product" data-pane={mobilePane}>
        <CalendarBoard
          today={today}
          cursor={cursor}
          mode={mode}
          weekOffset={weekOffset}
          topics={topics}
          sessions={plan.sessions}
          events={events}
          selectedId={selectedId}
          onCursor={setCursor}
          onOffset={setWeekOffset}
          onOpen={openTopic}
        />
        <AgentChat messages={messages} pending={pending} anthropic={anthropic} onSend={(text) => void onSend(text)} />
      </main>

      {sheet === 'compose' && (
        <Sheet title="New topic" onClose={() => setSheet(null)}>
          <p className="sheet-lede">Or tell Masar in the chat. Significance 1–10 decides who gets the open hours first.</p>
          <TopicComposer today={today} titleRef={titleRef} compact onAdd={addTopic} />
        </Sheet>
      )}

      {sheet === 'connect' && (
        <Sheet title="Outlook and MCP" onClose={() => setSheet(null)}>
          <ConnectSheet
            today={today}
            events={events}
            mcpServers={mcpServers}
            onEvents={setEvents}
            onMcp={setMcpServers}
          />
        </Sheet>
      )}

      {sheet === 'more' && (
        <Sheet title="More" onClose={() => setSheet(null)}>
          <div className="more-sheet">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setSheet('connect')}
            >
              Outlook & MCP
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setSheet(null)
                loadSample()
              }}
            >
              Load example
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setSheet(null)
                setMobilePane('agent')
              }}
            >
              Open agent
            </button>
          </div>
        </Sheet>
      )}

      {sheet === 'topic' && (
        <Sheet wide onClose={() => setSheet(null)}>
          <ResourcePanel
            today={today}
            topic={selected}
            snap={selectedSnap}
            pins={pins.filter((pin) => pin.topicId === selected?.id)}
            onUpdate={updateTopic}
            onRemove={removeTopic}
            onLog={(topicId, minutes) => {
              setLogs((current) => [...current, { id: crypto.randomUUID(), topicId, date: today, minutes }])
            }}
            onTogglePin={togglePin}
            onShowTopics={() => setSheet('compose')}
          />
        </Sheet>
      )}
    </div>
  )
}
