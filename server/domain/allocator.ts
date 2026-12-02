import { addDays, daysBetween, weekdayIndex } from './dates.ts'

export type TopicInput = {
  id: string
  title: string
  mastery: number
  deadline: string
  weight: number
}

export type StationDraft = {
  topicId: string
  date: string
  minutes: number
  order: number
}

/** Minutes still owed for a topic from mastery gap, weight, and deadline pressure. */
export function topicDemand(topic: TopicInput, today: string, blockMinutes: number): number {
  const gap = Math.max(0, 100 - Math.min(100, topic.mastery)) / 100
  const days = Math.max(1, daysBetween(today, topic.deadline))
  const urgency = topic.deadline < today ? 1.4 : Math.min(1.25, 8 / days)
  const weight = Math.min(10, Math.max(1, topic.weight)) / 10
  const blocks = Math.max(1, Math.round((gap * 4 + weight * 2) * urgency))
  return blocks * blockMinutes
}

export function allocateStations(
  topics: TopicInput[],
  availability: number[],
  today: string,
  horizonDays: number,
  blockMinutes: number,
): StationDraft[] {
  const capacity = new Map<string, number>()
  for (let i = 0; i < Math.max(1, horizonDays); i += 1) {
    const date = addDays(today, i)
    capacity.set(date, availability[weekdayIndex(date)] ?? 0)
  }

  const queue = topics
    .map((topic) => ({
      topic,
      remaining: topicDemand(topic, today, blockMinutes),
    }))
    .filter((item) => item.remaining > 0)
    .sort((a, b) => {
      const byDeadline = a.topic.deadline.localeCompare(b.topic.deadline)
      if (byDeadline !== 0) return byDeadline
      return b.topic.weight - a.topic.weight || a.topic.mastery - b.topic.mastery
    })

  const stations: StationDraft[] = []
  let order = 0
  const dates = [...capacity.keys()].sort()

  for (const item of queue) {
    let need = item.remaining
    for (const date of dates) {
      if (need <= 0) break
      if (item.topic.deadline >= today && date > item.topic.deadline) break
      const free = capacity.get(date) ?? 0
      if (free < Math.min(25, blockMinutes)) continue
      const take = Math.min(free, need, Math.max(blockMinutes, Math.min(free, blockMinutes * 2)))
      if (take < 25 && take < need) continue
      stations.push({ topicId: item.topic.id, date, minutes: take, order: order++ })
      capacity.set(date, free - take)
      need -= take
    }
  }

  return stations
}
