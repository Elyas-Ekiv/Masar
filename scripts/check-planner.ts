import { buildPlan } from '../src/lib/planner.ts'
import { sampleState } from '../src/lib/storage.ts'
import { addDays } from '../src/lib/dates.ts'

const today = '2026-12-02'
if (addDays(today, 2) !== '2026-12-04') throw new Error('addDays failed')

const sample = sampleState(today)
const plan = buildPlan(sample.topics, sample.logs, sample.availability, today)
const risk = (id: string) => plan.risks.find((item) => item.topicId === id)
const essayRisk = risk('topic-essay')
const on = (id: string, date: string) =>
  plan.sessions.filter((session) => session.topicId === id && session.date === date)

if (!essayRisk || essayRisk.unscheduledMinutes !== 210 || essayRisk.overdue) {
  throw new Error(`essay risk ${JSON.stringify(essayRisk)}`)
}
if (risk('topic-algebra') || risk('topic-biology')) {
  throw new Error(`unexpected risk ${JSON.stringify(plan.risks)}`)
}
const essayToday = on('topic-essay', today)
if (essayToday.length !== 1 || essayToday[0]?.status !== 'done' || essayToday[0]?.minutes !== 45) {
  throw new Error(`essay today ${JSON.stringify(essayToday)}`)
}
const essayThursday = on('topic-essay', '2026-12-03')
if (essayThursday.length !== 1 || essayThursday[0]?.minutes !== 60 || essayThursday[0]?.status !== 'planned') {
  throw new Error(`essay thursday ${JSON.stringify(essayThursday)}`)
}
const algebraSaturday = on('topic-algebra', '2026-12-05')
if (algebraSaturday[0]?.minutes !== 120) throw new Error(`algebra saturday ${JSON.stringify(algebraSaturday)}`)

console.log('planner ok', {
  sessions: plan.sessions.length,
  essayShort: essayRisk.unscheduledMinutes,
})
