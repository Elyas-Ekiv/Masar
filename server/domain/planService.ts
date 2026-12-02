import { prisma } from '../db.ts'
import { allocateStations } from './allocator.ts'
import { parseAvailability, startOfWeek, todayISO } from './dates.ts'
import { matchCatalog } from './resources.ts'

const STUDENT_ID = 'student-maya'

export async function getBootstrap() {
  const student = await ensureStudent()
  const plan = await prisma.plan.findFirst({
    where: { studentId: student.id },
    orderBy: { createdAt: 'desc' },
    include: stationInclude,
  })
  const catalogCount = await prisma.catalogItem.count()
  return {
    student: serializeStudent(student),
    plan: plan ? serializePlan(plan) : null,
    catalogCount,
  }
}

export async function updateProfile(input: {
  name?: string
  horizonDays?: number
  blockMinutes?: number
  availability?: number[]
}) {
  const student = await ensureStudent()
  const scheduleChanged = input.horizonDays !== undefined
    || input.blockMinutes !== undefined
    || input.availability !== undefined
  const next = await prisma.student.update({
    where: { id: student.id },
    data: {
      name: input.name?.trim() || student.name,
      horizonDays: clamp(input.horizonDays ?? student.horizonDays, 3, 21),
      blockMinutes: clamp(input.blockMinutes ?? student.blockMinutes, 25, 120),
      availability: input.availability
        ? JSON.stringify(input.availability.map((v) => clamp(v, 0, 480)))
        : student.availability,
    },
    include: { topics: { orderBy: { deadline: 'asc' } } },
  })
  if (scheduleChanged) await refreshPlanIfPresent()
  return serializeStudent(next)
}

export async function upsertTopic(input: {
  id?: string
  title: string
  mastery: number
  deadline: string
  weight: number
}) {
  const student = await ensureStudent()
  const title = input.title.trim()
  if (!title) throw Object.assign(new Error('Topic needs a title.'), { status: 400 })
  const data = {
    title,
    mastery: clamp(input.mastery, 0, 100),
    deadline: input.deadline,
    weight: clamp(input.weight, 1, 10),
  }
  if (input.id) {
    await prisma.topic.update({ where: { id: input.id }, data })
  } else {
    await prisma.topic.create({ data: { ...data, studentId: student.id } })
  }
  // Topics only show on the path after stations are rebuilt.
  await refreshPlanIfPresent()
  return getBootstrap()
}

export async function removeTopic(id: string) {
  await prisma.topic.delete({ where: { id } })
  await refreshPlanIfPresent()
  return getBootstrap()
}

async function refreshPlanIfPresent() {
  const student = await ensureStudent()
  const existing = await prisma.plan.findFirst({ where: { studentId: student.id } })
  if (!existing) return null
  return generatePlan()
}

export async function generatePlan() {
  const student = await ensureStudent()
  const topics = await prisma.topic.findMany({ where: { studentId: student.id } })
  const catalog = await prisma.catalogItem.findMany()
  const today = todayISO()
  const weekStart = startOfWeek(today)
  const availability = parseAvailability(student.availability)
  const drafts = allocateStations(
    topics,
    availability,
    today,
    student.horizonDays,
    student.blockMinutes,
  )

  await prisma.plan.deleteMany({ where: { studentId: student.id } })
  const plan = await prisma.plan.create({
    data: {
      studentId: student.id,
      weekStart,
      stations: {
        create: drafts.map((draft) => ({
          topicId: draft.topicId,
          date: draft.date,
          minutes: draft.minutes,
          order: draft.order,
          status: 'planned',
          materials: {
            create: matchCatalog(
              topics.find((topic) => topic.id === draft.topicId)?.title ?? '',
              catalog,
              3,
            ).map((pick) => ({ catalogItemId: pick.catalogItemId })),
          },
        })),
      },
    },
    include: stationInclude,
  })
  return serializePlan(plan)
}

export async function replan() {
  const student = await ensureStudent()
  const latest = await prisma.plan.findFirst({
    where: { studentId: student.id },
    orderBy: { createdAt: 'desc' },
    include: { stations: true },
  })
  const doneBoost = new Map<string, number>()
  if (latest) {
    for (const station of latest.stations) {
      if (station.status !== 'done') continue
      doneBoost.set(station.topicId, (doneBoost.get(station.topicId) ?? 0) + 8)
    }
  }

  const topics = await prisma.topic.findMany({ where: { studentId: student.id } })
  for (const topic of topics) {
    const boost = doneBoost.get(topic.id) ?? 0
    if (boost > 0) {
      await prisma.topic.update({
        where: { id: topic.id },
        data: { mastery: Math.min(100, topic.mastery + boost) },
      })
    }
  }
  return generatePlan()
}

export async function checkIn(stationId: string, status: 'done' | 'skipped' | 'planned') {
  const station = await prisma.station.update({
    where: { id: stationId },
    data: { status },
    include: {
      topic: true,
      materials: { include: { catalogItem: true } },
    },
  })
  if (status === 'done') {
    await prisma.topic.update({
      where: { id: station.topicId },
      data: { mastery: Math.min(100, station.topic.mastery + 5) },
    })
  }
  const plan = await prisma.plan.findUniqueOrThrow({
    where: { id: station.planId },
    include: stationInclude,
  })
  return serializePlan(plan)
}

export type DayPulseFeel = 'light' | 'steady' | 'heavy'

export async function saveDayPulse(input: { feel: DayPulseFeel; note?: string }) {
  const feel = input.feel
  if (feel !== 'light' && feel !== 'steady' && feel !== 'heavy') {
    throw Object.assign(new Error('feel must be light, steady, or heavy.'), { status: 400 })
  }
  const student = await ensureStudent()
  const latest = await prisma.plan.findFirst({
    where: { studentId: student.id },
    orderBy: { createdAt: 'desc' },
  })
  if (!latest) throw Object.assign(new Error('No plan to pulse yet.'), { status: 400 })
  const note = (input.note ?? '').trim().slice(0, 240)
  const pulse = {
    feel,
    note: note || undefined,
    at: new Date().toISOString(),
  }
  const plan = await prisma.plan.update({
    where: { id: latest.id },
    data: { pulseJson: JSON.stringify(pulse) },
    include: stationInclude,
  })
  return serializePlan(plan)
}

/** Skip overdue planned stations, then rebuild the path forward. */
export async function releaseAndReplan() {
  const student = await ensureStudent()
  const latest = await prisma.plan.findFirst({
    where: { studentId: student.id },
    orderBy: { createdAt: 'desc' },
    include: { stations: true },
  })
  if (!latest) return replan()
  const today = todayISO()
  const overdueIds = latest.stations
    .filter((station) => station.date < today && station.status === 'planned')
    .map((station) => station.id)
  if (overdueIds.length > 0) {
    await prisma.station.updateMany({
      where: { id: { in: overdueIds } },
      data: { status: 'skipped' },
    })
  }
  return replan()
}

export async function findResources(topicQuery: string) {
  const catalog = await prisma.catalogItem.findMany()
  const topics = await prisma.topic.findMany({ where: { studentId: STUDENT_ID } })
  const topic = topics.find((item) => item.title.toLowerCase().includes(topicQuery.toLowerCase()))
    ?? topics.find((item) => item.id === topicQuery)
  const title = topic?.title ?? topicQuery
  return matchCatalog(title, catalog, 3)
}

export async function explainPlan() {
  const boot = await getBootstrap()
  if (!boot.plan) return 'No plan yet. Generate a study path first.'
  const open = boot.plan.stations.filter((station) => station.status === 'planned')
  const lines = open.slice(0, 8).map((station) =>
    `${station.date}: ${station.topic.title} (${station.minutes}m) with ${station.materials.map((m) => m.kind).join(', ') || 'no materials'}`)
  return `${boot.student.name}'s path has ${open.length} open stations. ${lines.join(' · ')}`
}

async function ensureStudent() {
  const existing = await prisma.student.findUnique({
    where: { id: STUDENT_ID },
    include: { topics: { orderBy: { deadline: 'asc' } } },
  })
  if (existing) return existing
  throw Object.assign(new Error('Demo student missing. Run npm run db:seed.'), { status: 500 })
}

const stationInclude = {
  stations: {
    orderBy: [{ date: 'asc' as const }, { order: 'asc' as const }],
    include: {
      topic: true,
      materials: { include: { catalogItem: true } },
    },
  },
}

function serializeStudent(student: {
  id: string
  name: string
  horizonDays: number
  blockMinutes: number
  availability: string
  topics: { id: string; title: string; mastery: number; deadline: string; weight: number }[]
}) {
  return {
    id: student.id,
    name: student.name,
    horizonDays: student.horizonDays,
    blockMinutes: student.blockMinutes,
    availability: parseAvailability(student.availability),
    topics: student.topics.map((topic) => ({
      id: topic.id,
      title: topic.title,
      mastery: topic.mastery,
      deadline: topic.deadline,
      weight: topic.weight,
    })),
  }
}

function parsePulse(raw: string | null | undefined): {
  feel?: 'light' | 'steady' | 'heavy'
  note?: string
  at?: string
} | null {
  if (!raw || raw === '{}') return null
  try {
    const parsed = JSON.parse(raw) as { feel?: string; note?: string; at?: string }
    if (parsed.feel !== 'light' && parsed.feel !== 'steady' && parsed.feel !== 'heavy') return null
    return {
      feel: parsed.feel,
      note: typeof parsed.note === 'string' ? parsed.note : undefined,
      at: typeof parsed.at === 'string' ? parsed.at : undefined,
    }
  } catch {
    return null
  }
}

function serializePlan(plan: {
  id: string
  weekStart: string
  createdAt: Date
  pulseJson?: string | null
  stations: {
    id: string
    date: string
    minutes: number
    order: number
    status: string
    topic: { id: string; title: string; mastery: number; deadline: string; weight: number }
    materials: { catalogItem: { id: string; title: string; kind: string; url: string; blurb: string; source: string } }[]
  }[]
}) {
  return {
    id: plan.id,
    weekStart: plan.weekStart,
    createdAt: plan.createdAt.toISOString(),
    pulse: parsePulse(plan.pulseJson),
    stations: plan.stations.map((station) => ({
      id: station.id,
      date: station.date,
      minutes: station.minutes,
      order: station.order,
      status: station.status as 'planned' | 'done' | 'skipped',
      topic: {
        id: station.topic.id,
        title: station.topic.title,
        mastery: station.topic.mastery,
        deadline: station.topic.deadline,
        weight: station.topic.weight,
      },
      materials: station.materials.map((row) => ({
        id: row.catalogItem.id,
        title: row.catalogItem.title,
        kind: row.catalogItem.kind,
        url: row.catalogItem.url,
        blurb: row.catalogItem.blurb,
        source: row.catalogItem.source,
      })),
    })),
  }
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}
