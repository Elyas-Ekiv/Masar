import { toISODate } from './dates.ts'
import type { CalendarEvent } from '../types.ts'

export function parseIcs(text: string): CalendarEvent[] {
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '')
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1)
  const events: CalendarEvent[] = []

  for (const block of blocks) {
    const body = block.split(/END:VEVENT/i)[0] ?? ''
    const summary = field(body, 'SUMMARY') || 'Outlook event'
    const startRaw = field(body, 'DTSTART')
    const endRaw = field(body, 'DTEND')
    if (!startRaw) continue
    const start = parseStamp(startRaw)
    if (!start) continue
    const end = endRaw ? parseStamp(endRaw) : null
    let minutes = 60
    if (start.allDay) minutes = 4 * 60
    else if (end && !end.allDay) {
      minutes = Math.max(15, Math.round((end.at.getTime() - start.at.getTime()) / 60000))
    }
    events.push({
      id: `ics:${start.date}:${summary}:${events.length}`,
      title: summary.replace(/\\,/g, ',').replace(/\\n/g, ' '),
      date: start.date,
      minutes: Math.min(8 * 60, minutes),
      source: 'ics',
      start: start.time,
      end: end && !end.allDay ? end.time : undefined,
    })
  }
  return events
}

function field(body: string, name: string): string | null {
  const match = body.match(new RegExp(`^${name}[^:]*:(.*)$`, 'im'))
  return match?.[1]?.trim() ?? null
}

function parseStamp(value: string): { date: string; time?: string; at: Date; allDay: boolean } | null {
  const stamp = value.trim()
  const day = stamp.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (day) {
    const at = new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]))
    return { date: toISODate(at), at, allDay: true }
  }
  const full = stamp.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?Z?$/)
  if (!full) return null
  const utc = stamp.endsWith('Z')
  const at = utc
    ? new Date(Date.UTC(Number(full[1]), Number(full[2]) - 1, Number(full[3]), Number(full[4]), Number(full[5]), Number(full[6] ?? 0)))
    : new Date(Number(full[1]), Number(full[2]) - 1, Number(full[3]), Number(full[4]), Number(full[5]), Number(full[6] ?? 0))
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  return { date: toISODate(at), time, at, allDay: false }
}
