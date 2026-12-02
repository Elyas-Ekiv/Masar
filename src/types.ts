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

export type Plan = {
  id: string
  weekStart: string
  createdAt: string
  stations: Station[]
}

export type Bootstrap = {
  student: Student
  plan: Plan | null
  catalogCount: number
}

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
}
