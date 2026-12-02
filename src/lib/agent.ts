import { localAgent } from './local-agent.ts'
import type { AgentMutation, Persisted } from '../types.ts'

export type AgentReply = {
  message: string
  mutations: AgentMutation[]
  source: 'anthropic' | 'local'
}

export async function sendAgent(
  messages: { role: 'user' | 'assistant'; text: string }[],
  state: Persisted,
  today: string,
): Promise<AgentReply> {
  const payload = {
    messages,
    mcpServers: state.mcpServers,
    state: {
      today,
      availability: state.availability,
      topics: state.topics.map((topic) => ({
        title: topic.title,
        deadline: topic.deadline,
        hours: Math.round((topic.estimatedMinutes / 60) * 10) / 10,
        weight: topic.weight,
      })),
      events: state.events.map((event) => ({
        title: event.title,
        date: event.date,
        minutes: event.minutes,
      })),
    },
  }

  try {
    const response = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await response.json() as { message?: string; mutations?: AgentMutation[]; error?: string }
    if (response.ok && data.message) {
      return { message: data.message, mutations: data.mutations ?? [], source: 'anthropic' }
    }
    const fallback = localAgent(messages.at(-1)?.text ?? '', today)
    if (fallback) return { ...fallback, source: 'local' }
    throw new Error(data.error || 'Masar could not reach Claude.')
  } catch (error) {
    const fallback = localAgent(messages.at(-1)?.text ?? '', today)
    if (fallback) return { ...fallback, source: 'local' }
    throw error
  }
}

export async function agentHealth(): Promise<{ anthropic: boolean; outlook: boolean; outlookClientId: string }> {
  const fallback = {
    anthropic: false,
    outlook: Boolean(import.meta.env.VITE_MS_CLIENT_ID),
    outlookClientId: String(import.meta.env.VITE_MS_CLIENT_ID ?? ''),
  }
  try {
    const response = await fetch('/api/health')
    if (!response.ok) return fallback
    const data = await response.json() as { anthropic?: boolean; outlook?: boolean; outlookClientId?: string }
    return {
      anthropic: Boolean(data.anthropic),
      outlook: Boolean(data.outlook || data.outlookClientId),
      outlookClientId: data.outlookClientId || fallback.outlookClientId,
    }
  } catch {
    return fallback
  }
}
