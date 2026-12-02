import { weekdayFromName } from './dates.ts'
import type { AgentMutation } from '../types.ts'

const HOUR = /(?:(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h))/i
const MINUTE = /(?:(\d+)\s*(?:minutes?|mins?|m))/i

export function localAgent(text: string, today: string): { message: string; mutations: AgentMutation[] } | null {
  const mutations: AgentMutation[] = []
  const hours = parseHoursCommand(text)
  if (hours) mutations.push(hours)
  const topic = parseTopicCommand(text, today)
  if (topic) mutations.push(topic)
  const weight = parseWeightCommand(text)
  if (weight) mutations.push(weight)
  if (mutations.length === 0) return null
  return {
    message: hours
      ? 'I put those hours on the calendar.'
      : topic
        ? `I added ${topic.title}.`
        : 'I updated the plan.',
    mutations,
  }
}

function parseHoursCommand(text: string): AgentMutation | null {
  const days: { weekday: number; minutes: number }[] = []
  const lower = text.toLowerCase()
  const clauses = lower.split(/\band\b|,|;/).map((part) => part.trim()).filter(Boolean)
  const parts = clauses.length > 0 ? clauses : [lower]

  for (const clause of parts) {
    const minutes = readDuration(clause) ?? readDuration(lower)
    if (minutes === null) continue
    if (/\bweekdays?\b|\bweeknights?\b|\bweek nights?\b/.test(clause)) {
      for (const weekday of [1, 2, 3, 4, 5]) days.push({ weekday, minutes })
    }
    if (/\bweekends?\b/.test(clause)) {
      days.push({ weekday: 6, minutes }, { weekday: 0, minutes })
    }
    if (/\bevery day\b|\bdaily\b/.test(clause)) {
      for (let weekday = 0; weekday < 7; weekday += 1) days.push({ weekday, minutes })
    }
    const named = clause.matchAll(/\b(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/g)
    for (const match of named) {
      const weekday = weekdayFromName(match[1] ?? '')
      if (weekday !== null) days.push({ weekday, minutes })
    }
  }

  const unique = new Map<number, number>()
  for (const day of days) unique.set(day.weekday, day.minutes)
  if (unique.size === 0) return null
  return { type: 'set_hours', days: [...unique.entries()].map(([weekday, value]) => ({ weekday, minutes: value })) }
}

function parseTopicCommand(text: string, today: string): Extract<AgentMutation, { type: 'add_topic' }> | null {
  const match = text.match(/(?:add|study|prepare|revise)\s+(.+?)(?:\s+due\s+(\d{4}-\d{2}-\d{2})|,|\.|$)/i)
  if (!match?.[1] || /hour|monday|tuesday|weekend/.test(match[1].toLowerCase())) return null
  const title = match[1].replace(/\s+for\s+\d+.*/i, '').trim()
  if (title.length < 3) return null
  const hoursMatch = text.match(HOUR)
  return {
    type: 'add_topic',
    title,
    deadline: match[2] || today,
    hours: hoursMatch ? Number(hoursMatch[1]) : 2,
    weight: /\bexam\b|\bfinal\b|\bimportant\b/.test(text.toLowerCase()) ? 9 : 5,
  }
}

function parseWeightCommand(text: string): Extract<AgentMutation, { type: 'set_weight' }> | null {
  const match = text.match(/(?:weight|significance|importance)\s+(?:of\s+)?(.+?)\s+(?:to|is|=)\s+(\d{1,2})/i)
  if (!match?.[1] || !match[2]) return null
  return { type: 'set_weight', topic: match[1].trim(), weight: Number(match[2]) }
}

function readDuration(text: string): number | null {
  const hours = text.match(HOUR)
  const minutes = text.match(MINUTE)
  if (!hours && !minutes) return null
  const fromHours = hours ? Math.round(Number(hours[1]) * 60) : 0
  const fromMinutes = minutes ? Number(minutes[1]) : 0
  const total = fromHours + fromMinutes
  if (!Number.isFinite(total) || total <= 0) return null
  return Math.min(8 * 60, total)
}
