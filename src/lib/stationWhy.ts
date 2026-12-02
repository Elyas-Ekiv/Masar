import { weightLabel } from './format.ts'
import type { Station } from '../types.ts'

function daysBetween(from: string, to: string): number {
  const a = from.split('-').map(Number)
  const b = to.split('-').map(Number)
  const start = new Date(a[0] ?? 1970, (a[1] ?? 1) - 1, a[2] ?? 1)
  const end = new Date(b[0] ?? 1970, (b[1] ?? 1) - 1, b[2] ?? 1)
  return Math.round((end.getTime() - start.getTime()) / 86_400_000)
}

/** One-line “why this stop exists” — makes the heuristic path feel intentional. */
export function stationWhy(station: Station, today: string): string {
  const topic = station.topic
  const days = daysBetween(today, topic.deadline)
  const priority = weightLabel(topic.weight)
  const parts: string[] = []

  if (topic.deadline < today) parts.push('overdue pressure')
  else if (days <= 0) parts.push('due today')
  else if (days === 1) parts.push('due tomorrow')
  else if (days <= 7) parts.push(`due in ${days} days`)
  else parts.push('on the horizon')

  if (topic.mastery < 40) parts.push('mastery still early')
  else if (topic.mastery < 65) parts.push('building fluency')
  else parts.push('locking it in')

  if (priority === 'High') parts.push('High priority')
  else if (priority === 'Medium') parts.push('Medium priority')

  parts.push(`${station.minutes}m evening slot`)
  return parts.join(' · ')
}
