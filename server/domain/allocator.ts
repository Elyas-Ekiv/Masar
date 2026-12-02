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
  const minBlock = Math.min(25, blockMinutes)

  const fitsDeadline = (topic: TopicInput, date: string) =>
    topic.deadline < today || date <= topic.deadline

  const place = (topicId: string, date: string, minutes: number) => {
    stations.push({ topicId, date, minutes, order: order++ })
    capacity.set(date, (capacity.get(date) ?? 0) - minutes)
  }

  // Pass 1: every topic gets at least one station so "added" always shows on the path.
  for (const item of queue) {
    let placed = false
    for (const date of dates) {
      if (!fitsDeadline(item.topic, date)) continue
      const free = capacity.get(date) ?? 0
      if (free < minBlock) continue
      const take = Math.min(blockMinutes, free, item.remaining)
      place(item.topic.id, date, take)
      item.remaining -= take
      placed = true
      break
    }
    if (placed || item.remaining <= 0) continue

    // Steal a slice from the softest existing station on a valid day.
    const victim = [...stations]
      .filter((station) => fitsDeadline(item.topic, station.date) && station.minutes >= minBlock * 2)
      .sort((a, b) => b.minutes - a.minutes)[0]
    if (!victim) continue
    const take = Math.min(blockMinutes, Math.floor(victim.minutes / 2), item.remaining)
    if (take < minBlock) continue
    victim.minutes -= take
    place(item.topic.id, victim.date, take)
    item.remaining -= take
  }

  // Pass 2: fill remaining demand into leftover evenings.
  for (const item of queue) {
    let need = item.remaining
    for (const date of dates) {
      if (need <= 0) break
      if (!fitsDeadline(item.topic, date)) continue
      const free = capacity.get(date) ?? 0
      if (free < minBlock) continue
      const take = Math.min(free, need, Math.max(blockMinutes, Math.min(free, blockMinutes * 2)))
      if (take < minBlock && take < need) continue
      place(item.topic.id, date, take)
      need -= take
    }
    item.remaining = need
  }

  return stations
    .filter((station) => station.minutes >= minBlock)
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
    .map((station, index) => ({ ...station, order: index }))
}
