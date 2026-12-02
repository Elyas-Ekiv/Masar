const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayISO(now = new Date()): string {
  return toISODate(now)
}

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1)
}

export function addDays(iso: string, days: number): string {
  const date = parseISO(iso)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function weekdayIndex(iso: string): number {
  return parseISO(iso).getDay()
}

export function startOfWeek(iso: string): string {
  const day = weekdayIndex(iso)
  const delta = day === 0 ? -6 : 1 - day
  return addDays(iso, delta)
}

export function weekDates(today: string, offset: number): string[] {
  const start = addDays(startOfWeek(today), offset * 7)
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function daysBetween(from: string, to: string): number {
  const ms = parseISO(to).getTime() - parseISO(from).getTime()
  return Math.round(ms / 86_400_000)
}

export function weekdayName(index: number): string {
  return WEEKDAYS[index] ?? ''
}

export function formatWeekday(iso: string): string {
  return weekdayName(weekdayIndex(iso))
}

export function formatMonthDay(iso: string): string {
  const date = parseISO(iso)
  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''}`
}

export function formatDisplayDate(iso: string): string {
  const date = parseISO(iso)
  return `${WEEKDAYS_LONG[date.getDay()] ?? ''}, ${date.getDate()} ${MONTHS_LONG[date.getMonth()] ?? ''}`
}

export function deadlineLabel(deadline: string, today: string): string {
  const days = daysBetween(today, deadline)
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days > 1) return `Due in ${days} days`
  if (days === -1) return '1 day overdue'
  return `${Math.abs(days)} days overdue`
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes))
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (hours === 0) return `${rest}m`
  if (rest === 0) return `${hours}h`
  return `${hours}h ${rest}m`
}

export function hoursToInput(minutes: number): string {
  const hours = Math.round((minutes / 60) * 100) / 100
  return Number.isInteger(hours) ? String(hours) : String(hours)
}

export function parseHours(text: string): number | null {
  const value = Number(text)
  if (!Number.isFinite(value) || value <= 0 || value > 400) return null
  return Math.round(value * 60)
}

export function weekTitle(offset: number, start: string): string {
  if (offset === 0) return 'This week'
  if (offset === 1) return 'Next week'
  if (offset === -1) return 'Last week'
  return `Week of ${formatMonthDay(start)}`
}

export function monthTitle(iso: string): string {
  const date = parseISO(iso)
  return `${MONTHS_LONG[date.getMonth()] ?? ''} ${date.getFullYear()}`
}

export function startOfMonth(iso: string): string {
  const date = parseISO(iso)
  return toISODate(new Date(date.getFullYear(), date.getMonth(), 1))
}

export function addMonths(iso: string, months: number): string {
  const date = parseISO(iso)
  return toISODate(new Date(date.getFullYear(), date.getMonth() + months, 1))
}

export function monthGrid(iso: string): string[] {
  const start = startOfMonth(iso)
  const gridStart = startOfWeek(start)
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index))
}

export function sameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7)
}

export function weekdayFromName(name: string): number | null {
  const key = name.trim().toLowerCase()
  const names: Record<string, number> = {
    sunday: 0, sun: 0,
    monday: 1, mon: 1,
    tuesday: 2, tue: 2, tues: 2,
    wednesday: 3, wed: 3,
    thursday: 4, thu: 4, thur: 4, thurs: 4,
    friday: 5, fri: 5,
    saturday: 6, sat: 6,
  }
  return names[key] ?? null
}
