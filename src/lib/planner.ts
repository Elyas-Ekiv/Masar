import { addDays, daysBetween, weekdayIndex } from './dates.ts'
import { clampWeight } from './weight.ts'
import type { CalendarEvent, Risk, Session, StudyLog, Topic, TopicSnapshot } from '../types.ts'

const MIN_BLOCK = 25
const MAX_DAYS = 500

export function topicScore(topic: Topic, today: string): number {
  const days = Math.max(1, daysBetween(today, topic.deadline))
  const weight = clampWeight(topic.weight)
  const overdueBoost = topic.deadline < today ? 40 : 0
  return weight * 12 - days + overdueBoost
}

export function buildPlan(
  topics: Topic[],
  logs: StudyLog[],
  availability: number[],
  today: string,
  events: CalendarEvent[] = [],
): { sessions: Session[]; risks: Risk[] } {
  const topicIds = new Set(topics.map((topic) => topic.id))
  const validLogs = logs.filter((log) => topicIds.has(log.topicId) && log.minutes > 0)
  const capacity = new Map<string, number>()
  const busy = new Map<string, number>()
  for (const event of events) {
    busy.set(event.date, (busy.get(event.date) ?? 0) + Math.max(0, event.minutes))
  }

  const capacityFor = (date: string) => {
    const existing = capacity.get(date)
    if (existing !== undefined) return existing
    const blocked = busy.get(date) ?? 0
    const value = Math.max(0, (availability[weekdayIndex(date)] ?? 0) - blocked)
    capacity.set(date, value)
    return value
  }

  const sessions: Session[] = []

  for (const log of validLogs) {
    const free = capacityFor(log.date)
    capacity.set(log.date, Math.max(0, free - log.minutes))
    sessions.push({
      id: log.id,
      topicId: log.topicId,
      date: log.date,
      minutes: log.minutes,
      status: 'done',
    })
  }

  const doneByTopic = new Map<string, number>()
  for (const log of validLogs) {
    doneByTopic.set(log.topicId, (doneByTopic.get(log.topicId) ?? 0) + log.minutes)
  }

  const ranked = topics
    .map((topic) => ({
      topic,
      remaining: Math.max(0, topic.estimatedMinutes - (doneByTopic.get(topic.id) ?? 0)),
    }))
    .filter((item) => item.remaining > 0)
    .sort((a, b) => {
      const byScore = topicScore(b.topic, today) - topicScore(a.topic, today)
      if (byScore !== 0) return byScore
      return a.topic.deadline.localeCompare(b.topic.deadline)
    })

  const risks: Risk[] = []
  const overdueHorizon = addDays(today, 13)

  for (const item of ranked) {
    let need = item.remaining
    const overdue = item.topic.deadline < today
    const lastDay = overdue ? overdueHorizon : item.topic.deadline
    let cursor = today
    let guard = 0

    while (need > 0 && cursor <= lastDay && guard < MAX_DAYS) {
      guard += 1
      const free = capacityFor(cursor)
      if (free >= 15) {
        const take = Math.min(free, need)
        const isLast = cursor === lastDay
        if (take >= MIN_BLOCK || take === need || (isLast && take >= 15)) {
          sessions.push({
            id: `plan:${item.topic.id}:${cursor}`,
            topicId: item.topic.id,
            date: cursor,
            minutes: take,
            status: 'planned',
          })
          capacity.set(cursor, free - take)
          need -= take
        }
      }
      cursor = addDays(cursor, 1)
    }

    if (need > 0 || overdue) {
      risks.push({
        topicId: item.topic.id,
        unscheduledMinutes: need,
        overdue,
      })
    }
  }

  return { sessions, risks }
}

export function topicSnapshot(
  topic: Topic,
  logs: StudyLog[],
  sessions: Session[],
  risks: Risk[],
): TopicSnapshot {
  const done = logs
    .filter((log) => log.topicId === topic.id)
    .reduce((sum, log) => sum + log.minutes, 0)
  const plannedSessions = sessions.filter(
    (session) => session.topicId === topic.id && session.status === 'planned',
  )
  const planned = plannedSessions.reduce((sum, session) => sum + session.minutes, 0)
  const nextDate = plannedSessions.map((session) => session.date).sort()[0]
  return {
    done,
    planned,
    remaining: Math.max(0, topic.estimatedMinutes - done),
    risk: risks.find((risk) => risk.topicId === topic.id),
    nextDate,
  }
}

export function summarizeWeek(
  dates: string[],
  sessions: Session[],
  availability: number[],
  events: CalendarEvent[] = [],
): { capacity: number; planned: number; done: number; open: number; busy: number } {
  const inWeek = new Set(dates)
  let capacity = 0
  let busy = 0
  for (const date of dates) {
    const blocked = events
      .filter((event) => event.date === date)
      .reduce((sum, event) => sum + event.minutes, 0)
    busy += blocked
    capacity += Math.max(0, (availability[weekdayIndex(date)] ?? 0) - blocked)
  }
  let planned = 0
  let done = 0
  for (const session of sessions) {
    if (!inWeek.has(session.date)) continue
    if (session.status === 'planned') planned += session.minutes
    else done += session.minutes
  }
  return { capacity, planned, done, open: Math.max(0, capacity - planned - done), busy }
}
