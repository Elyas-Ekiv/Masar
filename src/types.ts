export type Priority = 'high' | 'medium' | 'low'

export type ResourceKind = 'book' | 'article' | 'paper' | 'video' | 'course'

export type Topic = {
  id: string
  title: string
  deadline: string
  estimatedMinutes: number
  priority: Priority
  weight: number
  createdAt: string
}

export type StudyLog = {
  id: string
  topicId: string
  date: string
  minutes: number
}

export type PinnedResource = {
  id: string
  topicId: string
  title: string
  kind: ResourceKind
  url: string
  source: string
  by?: string
  cover?: string
}

export type ResourceHit = {
  id: string
  title: string
  kind: ResourceKind
  url: string
  source: string
  by?: string
  meta?: string
  cover?: string
  blurb?: string
}

export type SessionStatus = 'planned' | 'done'

export type Session = {
  id: string
  topicId: string
  date: string
  minutes: number
  status: SessionStatus
}

export type Risk = {
  topicId: string
  unscheduledMinutes: number
  overdue: boolean
}

export type TopicSnapshot = {
  done: number
  planned: number
  remaining: number
  risk?: Risk
  nextDate?: string
}

export type CalendarEvent = {
  id: string
  title: string
  date: string
  minutes: number
  source: 'outlook' | 'ics'
  start?: string
  end?: string
}

export type McpServer = {
  id: string
  name: string
  url: string
}

export type ChatRole = 'user' | 'assistant'

export type ChatMessage = {
  id: string
  role: ChatRole
  text: string
}

export type AgentMutation =
  | { type: 'set_hours'; days: { weekday: number; minutes: number }[] }
  | { type: 'add_topic'; title: string; deadline: string; hours: number; weight: number }
  | { type: 'set_weight'; topic: string; weight: number }
  | { type: 'update_topic'; topic: string; title?: string; deadline?: string; hours?: number }
  | { type: 'remove_topic'; topic: string }

export type Persisted = {
  topics: Topic[]
  logs: StudyLog[]
  pins: PinnedResource[]
  availability: number[]
  selectedTopicId: string | null
  events: CalendarEvent[]
  mcpServers: McpServer[]
}
