export function todayISO(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1)
}

export function addDays(iso: string, days: number): string {
  const date = parseISO(iso)
  date.setDate(date.getDate() + days)
  return todayISO(date)
}

export function weekdayIndex(iso: string): number {
  return parseISO(iso).getDay()
}

export function startOfWeek(iso: string): string {
  const day = weekdayIndex(iso)
  const delta = day === 0 ? -6 : 1 - day
  return addDays(iso, delta)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / 86_400_000)
}

export function parseAvailability(raw: string): number[] {
  try {
    const value = JSON.parse(raw) as unknown
    if (!Array.isArray(value) || value.length !== 7) return [0, 90, 90, 90, 90, 60, 120]
    return value.map((item) => Math.min(8 * 60, Math.max(0, Math.round(Number(item) || 0))))
  } catch {
    return [0, 90, 90, 90, 90, 60, 120]
  }
}
