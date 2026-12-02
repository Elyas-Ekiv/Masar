export type Topic = {
  id: string
  title: string
  mastery: number
  deadline: string
  weight: number
}

export type Student = {
  id: string
  name: string
  horizonDays: number
  blockMinutes: number
  availability: number[]
  topics: Topic[]
}

export type Material = {
  id: string
  title: string
  kind: string
  url: string
  blurb: string
  source: string
}

export type Station = {
  id: string
  date: string
  minutes: number
  order: number
  status: 'planned' | 'done' | 'skipped'
  topic: Topic
  materials: Material[]
}

export type DayPulseFeel = 'light' | 'steady' | 'heavy'

export type DayPulse = {
  feel: DayPulseFeel
  note?: string
  at?: string
}

export type Plan = {
  id: string
  weekStart: string
  createdAt: string
  pulse?: DayPulse | null
  stations: Station[]
}

export type Bootstrap = {
  student: Student
  plan: Plan | null
  catalogCount: number
}

export type AgentStat = { label: string; value: string; tone?: 'ok' | 'warn' | 'accent' }
export type AgentStationChip = {
  id: string
  title: string
  minutes: number
  status: string
  kinds: string[]
}
export type AgentDayCard = {
  date: string
  label: string
  isToday: boolean
  stations: AgentStationChip[]
}
export type AgentMaterialCard = {
  id: string
  title: string
  kind: string
  url: string
  blurb: string
  source: string
}
export type AgentAction = { label: string; prompt: string }

export type AgentCard =
  | { type: 'stats'; items: AgentStat[] }
  | { type: 'days'; title?: string; days: AgentDayCard[] }
  | { type: 'materials'; topic: string; items: AgentMaterialCard[] }
  | { type: 'actions'; items: AgentAction[] }

export type AgentAttachment = {
  name: string
  mimeType: string
  /** Base64 data URL for images (and PDFs when sent for vision). */
  dataUrl?: string
  /** Extracted plain text for text/* notes. */
  text?: string
}

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  cards?: AgentCard[]
  attachments?: AgentAttachment[]
}
