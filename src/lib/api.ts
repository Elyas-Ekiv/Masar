import type { AgentAttachment, AgentCard, Bootstrap, DayPulseFeel, Plan, Student } from '../types.ts'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  const data = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(data.error || 'Request failed')
  return data
}

export function fetchBootstrap() {
  return request<Bootstrap>('/api/bootstrap')
}

export function saveProfile(body: Partial<Student> & { availability?: number[] }) {
  return request<{ student: Student }>('/api/profile', { method: 'POST', body: JSON.stringify(body) })
}

export function saveTopic(body: { id?: string; title: string; mastery: number; deadline: string; weight: number }) {
  return request<Bootstrap>('/api/topics', { method: 'POST', body: JSON.stringify(body) })
}

export function deleteTopic(id: string) {
  return request<Bootstrap>(`/api/topics/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function generatePlan() {
  return request<{ plan: Plan }>('/api/plan/generate', { method: 'POST', body: '{}' })
}

export function replanPath() {
  return request<{ plan: Plan }>('/api/plan/replan', { method: 'POST', body: '{}' })
}

export function releaseAndReplanPath() {
  return request<{ plan: Plan }>('/api/plan/release-replan', { method: 'POST', body: '{}' })
}

export function savePulse(feel: DayPulseFeel, note?: string) {
  return request<{ plan: Plan }>('/api/plan/pulse', {
    method: 'POST',
    body: JSON.stringify({ feel, note }),
  })
}

export function checkIn(stationId: string, status: 'done' | 'skipped' | 'planned') {
  return request<{ plan: Plan }>('/api/stations/check-in', {
    method: 'POST',
    body: JSON.stringify({ stationId, status }),
  })
}

export function chatAgent(
  messages: { role: 'user' | 'assistant'; text: string; attachments?: AgentAttachment[] }[],
) {
  return request<{ message: string; cards?: AgentCard[]; refresh?: boolean }>('/api/agent', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  })
}

export function health() {
  return request<{ anthropic: boolean }>('/api/health')
}
