import { addDays } from './dates.ts'
import { clampWeight, priorityFromWeight, weightFromPriority } from './weight.ts'
import type { CalendarEvent, McpServer, Persisted, PinnedResource, Priority, StudyLog, Topic } from '../types.ts'

const KEY = 'masar.v2'
const LEGACY = 'masar.v1'

export const DEFAULT_AVAILABILITY = [0, 0, 0, 0, 0, 0, 0]

export function loadState(): Persisted | null {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY)
    if (!raw) return null
    const data = JSON.parse(raw) as unknown
    if (!data || typeof data !== 'object') return null
    const record = data as Persisted
    if (!Array.isArray(record.topics) || !Array.isArray(record.logs) || !Array.isArray(record.pins)) return null
    if (!Array.isArray(record.availability) || record.availability.length !== 7) return null

    const topics = record.topics.filter(isTopic).map(normalizeTopic)
    const ids = new Set(topics.map((topic) => topic.id))
    return {
      topics,
      logs: record.logs.filter((log) => isLog(log) && ids.has(log.topicId)),
      pins: record.pins.filter((pin) => isPin(pin) && ids.has(pin.topicId)),
      availability: record.availability.map((value) => {
        const minutes = typeof value === 'number' ? value : 0
        return Math.min(8 * 60, Math.max(0, Math.round(minutes)))
      }),
      selectedTopicId:
        typeof record.selectedTopicId === 'string' && ids.has(record.selectedTopicId)
          ? record.selectedTopicId
          : topics[0]?.id ?? null,
      events: Array.isArray(record.events) ? record.events.filter(isEvent) : [],
      mcpServers: Array.isArray(record.mcpServers) ? record.mcpServers.filter(isMcp) : [],
    }
  } catch {
    return null
  }
}

export function saveState(state: Persisted): void {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function sampleState(today: string): Persisted {
  const essay: Topic = {
    id: 'topic-essay',
    title: 'Modernism essay',
    deadline: addDays(today, 2),
    estimatedMinutes: 6 * 60,
    priority: 'high',
    weight: 9,
    createdAt: new Date().toISOString(),
  }
  const algebra: Topic = {
    id: 'topic-algebra',
    title: 'Linear algebra',
    deadline: addDays(today, 12),
    estimatedMinutes: 7 * 60,
    priority: 'high',
    weight: 8,
    createdAt: new Date().toISOString(),
  }
  const biology: Topic = {
    id: 'topic-biology',
    title: 'Cell biology',
    deadline: addDays(today, 21),
    estimatedMinutes: 5 * 60,
    priority: 'medium',
    weight: 5,
    createdAt: new Date().toISOString(),
  }

  const pins: PinnedResource[] = [
    {
      id: 'pin-essay-wiki',
      topicId: essay.id,
      title: 'Modernist literature',
      kind: 'article',
      url: 'https://en.wikipedia.org/wiki/Modernist_literature',
      source: 'Wikipedia',
    },
    {
      id: 'pin-algebra-wiki',
      topicId: algebra.id,
      title: 'Linear algebra',
      kind: 'article',
      url: 'https://en.wikipedia.org/wiki/Linear_algebra',
      source: 'Wikipedia',
    },
    {
      id: 'pin-algebra-video',
      topicId: algebra.id,
      title: 'Linear algebra lectures',
      kind: 'video',
      url: 'https://www.youtube.com/results?search_query=linear%20algebra%20lecture',
      source: 'YouTube',
    },
    {
      id: 'pin-biology-book',
      topicId: biology.id,
      title: 'Biology 2e',
      kind: 'book',
      url: 'https://openstax.org/details/books/biology-2e',
      source: 'OpenStax',
    },
  ]

  return {
    topics: [essay, algebra, biology],
    logs: [{ id: 'log-essay-1', topicId: essay.id, date: today, minutes: 45 }],
    pins,
    availability: [90, 60, 60, 60, 60, 45, 120],
    selectedTopicId: essay.id,
    events: [],
    mcpServers: [],
  }
}

function normalizeTopic(topic: Topic): Topic {
  const weight = topic.weight ? clampWeight(topic.weight) : weightFromPriority(topic.priority)
  return { ...topic, weight, priority: priorityFromWeight(weight) }
}

function isTopic(value: unknown): value is Topic {
  if (!value || typeof value !== 'object') return false
  const topic = value as Topic
  const priority: Priority | string = topic.priority
  return typeof topic.id === 'string'
    && typeof topic.title === 'string'
    && topic.title.trim().length > 0
    && typeof topic.deadline === 'string'
    && typeof topic.estimatedMinutes === 'number'
    && topic.estimatedMinutes > 0
    && (priority === 'high' || priority === 'medium' || priority === 'low')
    && typeof topic.createdAt === 'string'
}

function isLog(value: unknown): value is StudyLog {
  if (!value || typeof value !== 'object') return false
  const log = value as StudyLog
  return typeof log.id === 'string'
    && typeof log.topicId === 'string'
    && typeof log.date === 'string'
    && typeof log.minutes === 'number'
    && log.minutes > 0
}

function isPin(value: unknown): value is PinnedResource {
  if (!value || typeof value !== 'object') return false
  const pin = value as PinnedResource
  return typeof pin.id === 'string'
    && typeof pin.topicId === 'string'
    && typeof pin.title === 'string'
    && typeof pin.url === 'string'
    && typeof pin.source === 'string'
    && (pin.kind === 'book' || pin.kind === 'article' || pin.kind === 'paper' || pin.kind === 'video' || pin.kind === 'course')
}

function isEvent(value: unknown): value is CalendarEvent {
  if (!value || typeof value !== 'object') return false
  const event = value as CalendarEvent
  return typeof event.id === 'string'
    && typeof event.title === 'string'
    && typeof event.date === 'string'
    && typeof event.minutes === 'number'
    && (event.source === 'outlook' || event.source === 'ics')
}

function isMcp(value: unknown): value is McpServer {
  if (!value || typeof value !== 'object') return false
  const server = value as McpServer
  if (typeof server.id !== 'string' || typeof server.name !== 'string' || typeof server.url !== 'string') return false
  try {
    const url = new URL(server.url)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
