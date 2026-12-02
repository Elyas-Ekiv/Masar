import Anthropic from '@anthropic-ai/sdk'
import { MASAR_TOOLS } from './tools.ts'
import type { AgentMutation, McpServer } from '../src/types.ts'

type AgentState = {
  today: string
  availability: number[]
  topics: { title: string; deadline: string; hours: number; weight: number }[]
  events: { title: string; date: string; minutes: number }[]
}

export type AgentRequest = {
  messages: { role: 'user' | 'assistant'; text: string }[]
  state: AgentState
  mcpServers?: McpServer[]
}

export type AgentResult = {
  message: string
  mutations: AgentMutation[]
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export async function runAgent(input: AgentRequest): Promise<AgentResult> {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) {
    throw Object.assign(new Error('Anthropic is not configured. Add ANTHROPIC_API_KEY to .env.'), { status: 503 })
  }

  const extra = await loadMcpTools(input.mcpServers ?? [])
  const tools = [...MASAR_TOOLS, ...extra.tools] as Anthropic.Messages.ToolUnion[]
  const client = new Anthropic({ apiKey: key })
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
  const mutations: AgentMutation[] = []

  const messages: Anthropic.Messages.MessageParam[] = input.messages.map((message) => ({
    role: message.role,
    content: message.text,
  }))

  for (let round = 0; round < 4; round += 1) {
    const response = await client.messages.create({
      model,
      max_tokens: 1200,
      system: systemPrompt(input.state),
      tools,
      messages,
    })

    const toolUses = response.content.filter((block) => block.type === 'tool_use')
    const text = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim()

    if (toolUses.length === 0 || response.stop_reason === 'end_turn') {
      return { message: text || 'Done.', mutations }
    }

    const toolResults: Anthropic.Messages.ToolResultBlockParam[] = []
    for (const use of toolUses) {
      if (use.name.startsWith('mcp__')) {
        const result = await extra.call(use.name, use.input)
        toolResults.push({ type: 'tool_result', tool_use_id: use.id, content: result })
        continue
      }
      const mutation = mutationFromTool(use.name, use.input)
      if (mutation) mutations.push(mutation)
      toolResults.push({
        type: 'tool_result',
        tool_use_id: use.id,
        content: mutation ? 'Applied to the Masar calendar.' : 'That tool is not available.',
      })
    }

    messages.push({ role: 'assistant', content: response.content })
    messages.push({ role: 'user', content: toolResults })
  }

  return { message: 'I updated the calendar.', mutations }
}

function systemPrompt(state: AgentState): string {
  const hours = state.availability
    .map((minutes, index) => `${WEEKDAYS[index]}: ${minutes === 0 ? 'off' : `${Math.round(minutes / 60 * 10) / 10}h`}`)
    .join(', ')
  const topics = state.topics.length === 0
    ? 'None yet.'
    : state.topics.map((topic) => `${topic.title} (due ${topic.deadline}, ${topic.hours}h, weight ${topic.weight}/10)`).join('; ')
  const busy = state.events.length === 0
    ? 'No Outlook events on the calendar.'
    : state.events.slice(0, 12).map((event) => `${event.date} ${event.title} (${event.minutes}m)`).join('; ')

  return `You are Masar, a calm study companion inside a student calendar.
Today is ${state.today}.
Weekly study hours: ${hours}.
Topics: ${topics}
Busy from Outlook: ${busy}

When the student tells you when they can study, call set_hours. Convert hours to minutes. Weekdays: Sunday=0 … Saturday=6.
If they say weekdays, set Monday–Friday. If they say weekends, set Saturday and Sunday.
When they name a subject, add_topic with a deadline (ISO date), hours, and a weight 1–10 for how much it matters.
Prefer tools over asking for a form. Keep replies short, in complete sentences. Do not mention tools or JSON.`
}

function mutationFromTool(name: string, input: unknown): AgentMutation | null {
  if (!input || typeof input !== 'object') return null
  const record = input as Record<string, unknown>
  if (name === 'set_hours' && Array.isArray(record.days)) {
    const days = record.days.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const day = item as { weekday?: unknown; minutes?: unknown }
      if (typeof day.weekday !== 'number' || typeof day.minutes !== 'number') return []
      return [{ weekday: day.weekday, minutes: day.minutes }]
    })
    return { type: 'set_hours', days }
  }
  if (name === 'add_topic' && typeof record.title === 'string') {
    return {
      type: 'add_topic',
      title: record.title,
      deadline: typeof record.deadline === 'string' ? record.deadline : '',
      hours: typeof record.hours === 'number' ? record.hours : 2,
      weight: typeof record.weight === 'number' ? record.weight : 5,
    }
  }
  if (name === 'set_weight' && typeof record.topic === 'string' && typeof record.weight === 'number') {
    return { type: 'set_weight', topic: record.topic, weight: record.weight }
  }
  if (name === 'update_topic' && typeof record.topic === 'string') {
    return {
      type: 'update_topic',
      topic: record.topic,
      title: typeof record.title === 'string' ? record.title : undefined,
      deadline: typeof record.deadline === 'string' ? record.deadline : undefined,
      hours: typeof record.hours === 'number' ? record.hours : undefined,
    }
  }
  if (name === 'remove_topic' && typeof record.topic === 'string') {
    return { type: 'remove_topic', topic: record.topic }
  }
  return null
}

type ExtraTools = {
  tools: Anthropic.Messages.ToolUnion[]
  call: (name: string, input: unknown) => Promise<string>
}

async function loadMcpTools(servers: McpServer[]): Promise<ExtraTools> {
  const tools: Anthropic.Messages.ToolUnion[] = []
  const routes = new Map<string, { url: string; tool: string }>()

  for (const server of servers.slice(0, 6)) {
    try {
      const listed = await mcpRpc(server.url, 'tools/list', {})
      const items = (listed as { tools?: unknown }).tools
      if (!Array.isArray(items)) continue
      for (const item of items) {
        if (!item || typeof item !== 'object') continue
        const tool = item as { name?: unknown; description?: unknown; inputSchema?: unknown }
        if (typeof tool.name !== 'string') continue
        const name = `mcp__${safe(server.id)}__${safe(tool.name)}`
        routes.set(name, { url: server.url, tool: tool.name })
        tools.push({
          name,
          description: `[${server.name}] ${typeof tool.description === 'string' ? tool.description : tool.name}`,
          input_schema: (tool.inputSchema && typeof tool.inputSchema === 'object'
            ? tool.inputSchema
            : { type: 'object' }) as Anthropic.Messages.Tool.InputSchema,
        })
      }
    } catch {
      // Skip servers that are down or do not speak MCP.
    }
  }

  return {
    tools,
    call: async (name, input) => {
      const route = routes.get(name)
      if (!route) return 'Unknown MCP tool.'
      try {
        const result = await mcpRpc(route.url, 'tools/call', { name: route.tool, arguments: input })
        return JSON.stringify(result).slice(0, 4000)
      } catch (error) {
        return error instanceof Error ? error.message : 'MCP call failed.'
      }
    },
  }
}

async function mcpRpc(url: string, method: string, params: unknown): Promise<unknown> {
  const parsed = new URL(url)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Unsupported MCP URL')
  const response = await fetch(parsed, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`MCP ${response.status}`)
  const payload = await response.json() as { result?: unknown; error?: { message?: string } }
  if (payload.error) throw new Error(payload.error.message || 'MCP error')
  return payload.result
}

function safe(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32)
}
