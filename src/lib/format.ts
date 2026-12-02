const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatMinutes(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes))
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (hours === 0) return `${rest}m`
  if (rest === 0) return `${hours}h`
  return `${hours}h ${rest}m`
}

export function formatDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`
}

export function formatDayLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  return `${WEEKDAYS_LONG[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`
}

export function todayISO(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function weekdayName(index: number): string {
  return WEEKDAYS_LONG[index] ?? WEEKDAYS[index] ?? ''
}

/** Topic weight chips: Low=3, Medium=5, High=9 (API still stores 1–10). */
export const WEIGHT_LEVELS = [
  { label: 'Low', weight: 3 },
  { label: 'Medium', weight: 5 },
  { label: 'High', weight: 9 },
] as const

export type WeightLabel = (typeof WEIGHT_LEVELS)[number]['label']

/** Map stored integer weight → Low / Medium / High for UI copy. */
export function weightLabel(weight: number): WeightLabel {
  if (weight >= 8) return 'High'
  if (weight >= 5) return 'Medium'
  return 'Low'
}
