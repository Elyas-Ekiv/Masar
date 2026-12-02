import type { Priority } from '../types.ts'

export function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 5
  return Math.min(10, Math.max(1, Math.round(value)))
}

export function weightFromPriority(priority: Priority): number {
  if (priority === 'high') return 9
  if (priority === 'low') return 3
  return 5
}

export function priorityFromWeight(weight: number): Priority {
  if (weight >= 8) return 'high'
  if (weight <= 3) return 'low'
  return 'medium'
}
