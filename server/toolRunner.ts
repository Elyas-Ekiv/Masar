import {
  checkIn,
  explainPlan,
  findResources,
  generatePlan,
  replan,
  updateProfile,
  upsertTopic,
} from './domain/planService.ts'
import { isAllowlistedTool } from './tools.ts'

export async function runAllowlistedTool(name: string, input: unknown): Promise<unknown> {
  if (!isAllowlistedTool(name)) {
    throw Object.assign(new Error(`Tool ${name} is not allowlisted.`), { status: 400 })
  }
  const args = (input && typeof input === 'object') ? input as Record<string, unknown> : {}

  switch (name) {
    case 'generate_plan':
      return generatePlan()
    case 'replan':
      return replan()
    case 'check_in': {
      const stationId = String(args.stationId ?? '')
      const status = args.status
      if (!stationId || (status !== 'done' && status !== 'skipped' && status !== 'planned')) {
        throw Object.assign(new Error('check_in needs stationId and status.'), { status: 400 })
      }
      return checkIn(stationId, status)
    }
    case 'update_profile':
      return updateProfile({
        name: typeof args.name === 'string' ? args.name : undefined,
        horizonDays: typeof args.horizonDays === 'number' ? args.horizonDays : undefined,
        blockMinutes: typeof args.blockMinutes === 'number' ? args.blockMinutes : undefined,
        availability: Array.isArray(args.availability)
          ? args.availability.map((v) => Number(v))
          : undefined,
      })
    case 'upsert_topic':
      return upsertTopic({
        id: typeof args.id === 'string' ? args.id : undefined,
        title: String(args.title ?? ''),
        mastery: Number(args.mastery ?? 40),
        deadline: String(args.deadline ?? ''),
        weight: Number(args.weight ?? 5),
      })
    case 'find_resources':
      return findResources(String(args.topic ?? ''))
    case 'explain_plan':
      return { summary: await explainPlan() }
    default:
      throw Object.assign(new Error(`Unhandled tool ${name}`), { status: 400 })
  }
}
