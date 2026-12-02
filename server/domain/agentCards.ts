import { todayISO } from './dates.ts'
import type { getBootstrap } from './planService.ts'

type Boot = Awaited<ReturnType<typeof getBootstrap>>
type Station = NonNullable<Boot['plan']>['stations'][number]
type Material = Station['materials'][number]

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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function dayLabel(iso: string, today: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  const base = `${WEEKDAYS[date.getDay()]} ${d} ${MONTHS[date.getMonth()]}`
  if (iso === today) return `Today · ${base}`
  const tomorrow = new Date()
  tomorrow.setHours(0, 0, 0, 0)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tIso = todayISO(tomorrow)
  if (iso === tIso) return `Tomorrow · ${base}`
  return base
}

function chip(station: Station): AgentStationChip {
  return {
    id: station.id,
    title: station.topic.title,
    minutes: station.minutes,
    status: station.status,
    kinds: station.materials.map((m) => m.kind),
  }
}

function groupDays(stations: Station[], today: string, onlyOpen = false): AgentDayCard[] {
  const map = new Map<string, Station[]>()
  for (const station of stations) {
    if (onlyOpen && station.status !== 'planned') continue
    const list = map.get(station.date) ?? []
    list.push(station)
    map.set(station.date, list)
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      date,
      label: dayLabel(date, today),
      isToday: date === today,
      stations: list.map(chip),
    }))
}

export function pathOverviewCards(boot: Boot): { message: string; cards: AgentCard[] } {
  const today = todayISO()
  if (!boot.plan) {
    return {
      message: 'No path yet — build one from your topics and free evenings.',
      cards: [{ type: 'actions', items: [{ label: 'Build my path', prompt: 'Generate my study path for this week' }] }],
    }
  }
  const open = boot.plan.stations.filter((s) => s.status === 'planned')
  const done = boot.plan.stations.filter((s) => s.status === 'done').length
  const skipped = boot.plan.stations.filter((s) => s.status === 'skipped').length
  const todayOpen = open.filter((s) => s.date === today)
  const days = groupDays(open, today, true)
  const firstTopic = todayOpen[0]?.topic.title ?? open[0]?.topic.title

  return {
    message: todayOpen.length
      ? `${todayOpen.length} left today — tap a material on the path, or ask for links here.`
      : `Today is clear. ${open.length} still open later this week.`,
    cards: [
      {
        type: 'stats',
        items: [
          { label: 'Today', value: String(todayOpen.length), tone: todayOpen.length ? 'accent' : 'ok' },
          { label: 'Open', value: String(open.length) },
          { label: 'Done', value: String(done), tone: 'ok' },
          { label: 'Skipped', value: String(skipped), tone: skipped ? 'warn' : undefined },
        ],
      },
      { type: 'days', title: 'Stations', days },
      {
        type: 'actions',
        items: [
          ...(firstTopic ? [{ label: `Materials · ${firstTopic}`, prompt: `Find resources for ${firstTopic}` }] : []),
          { label: 'Replan week', prompt: 'I skipped some stations — replan' },
          { label: 'What’s left today?', prompt: 'What’s left on today’s path?' },
        ],
      },
    ],
  }
}

export function todayCards(boot: Boot): { message: string; cards: AgentCard[] } {
  return pathOverviewCards(boot)
}

export function materialsCards(
  topic: string,
  picks: { catalogItemId: string; title: string; kind: string; url: string; blurb: string; source: string }[],
): { message: string; cards: AgentCard[] } {
  return {
    message: picks.length
      ? `Curated catalog matches for ${topic} — open a link, nothing invented.`
      : `No catalog hit for “${topic}”. Try another topic name.`,
    cards: [
      {
        type: 'materials',
        topic,
        items: picks.map((pick) => ({
          id: pick.catalogItemId,
          title: pick.title,
          kind: pick.kind,
          url: pick.url,
          blurb: pick.blurb,
          source: pick.source,
        })),
      },
      {
        type: 'actions',
        items: [
          { label: 'Explain the path', prompt: 'Explain the plan' },
          { label: 'What’s left today?', prompt: 'What’s left on today’s path?' },
        ],
      },
    ],
  }
}

export function materialCardsFromStations(
  stations: Station[],
  topicHint?: string,
): Extract<AgentCard, { type: 'materials' }> | null {
  const match = topicHint
    ? stations.find((s) => s.topic.title.toLowerCase().includes(topicHint.toLowerCase()))
    : stations.find((s) => s.status === 'planned' && s.materials.length > 0)
  if (!match || match.materials.length === 0) return null
  return {
    type: 'materials',
    topic: match.topic.title,
    items: match.materials.map((m: Material) => ({
      id: m.id,
      title: m.title,
      kind: m.kind,
      url: m.url,
      blurb: m.blurb,
      source: m.source,
    })),
  }
}

export function shortPathCards(boot: Boot, headline: string): { message: string; cards: AgentCard[] } {
  const overview = pathOverviewCards(boot)
  return { message: headline, cards: overview.cards }
}
