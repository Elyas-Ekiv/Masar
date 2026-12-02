import Anthropic from '@anthropic-ai/sdk'
import {
  materialCardsFromStations,
  materialsCards,
  pathOverviewCards,
  shortPathCards,
  type AgentCard,
} from './domain/agentCards.ts'
import { getBootstrap } from './domain/planService.ts'
import { todayISO } from './domain/dates.ts'
import { runAllowlistedTool } from './toolRunner.ts'
import { MASAR_TOOLS } from './tools.ts'

export type AgentRequest = {
  messages: { role: 'user' | 'assistant'; text: string }[]
}

export type AgentResult = {
  message: string
  cards?: AgentCard[]
  refresh?: boolean
}

export async function runAgent(input: AgentRequest): Promise<AgentResult> {
  const key = process.env.ANTHROPIC_API_KEY
  const latest = input.messages.at(-1)?.text ?? ''

  if (!key) {
    return templateAgent(latest)
  }

  const boot = await getBootstrap()
  const client = new Anthropic({ apiKey: key })
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
  const tools = [...MASAR_TOOLS] as Anthropic.Messages.ToolUnion[]
  let refresh = false
  const collected: unknown[] = []
  const toolNames: string[] = []

  const messages: Anthropic.Messages.MessageParam[] = input.messages.map((message) => ({
    role: message.role,
    content: message.text,
  }))

  for (let round = 0; round < 4; round += 1) {
    const response = await client.messages.create({
      model,
      max_tokens: 500,
      system: `You are Masar, a daily study-path companion.
Today is ${todayISO()}. Student: ${boot.student.name}.
The UI renders structured cards (days, times, material links). Your text must be ONE short sentence only — never list dates, stations, or URLs in prose. Call tools; the app paints the data.
Only use allowlisted tools. Never invent URLs or schedule slots.`,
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
      const cards = await cardsFromToolHistory(toolNames, collected, latest)
      const fallback = pathOverviewCards(await getBootstrap())
      return {
        message: shorten(text) || fallback.message,
        cards: cards.length ? cards : fallback.cards,
        refresh,
      }
    }

    const toolResults: Anthropic.Messages.ToolResultBlockParam[] = []
    for (const use of toolUses) {
      try {
        const result = await runAllowlistedTool(use.name, use.input)
        refresh = true
        collected.push(result)
        toolNames.push(use.name)
        toolResults.push({
          type: 'tool_result',
          tool_use_id: use.id,
          content: JSON.stringify(result).slice(0, 4000),
        })
      } catch (error) {
        toolResults.push({
          type: 'tool_result',
          tool_use_id: use.id,
          content: error instanceof Error ? error.message : 'Tool failed',
          is_error: true,
        })
      }
    }

    messages.push({ role: 'assistant', content: response.content })
    messages.push({ role: 'user', content: toolResults })
  }

  const bootAfter = await getBootstrap()
  return { ...shortPathCards(bootAfter, 'Path updated.'), refresh: true }
}

async function cardsFromToolHistory(names: string[], results: unknown[], latest: string): Promise<AgentCard[]> {
  const boot = await getBootstrap()
  if (names.includes('find_resources')) {
    const idx = names.lastIndexOf('find_resources')
    const picks = results[idx]
    if (Array.isArray(picks)) {
      const topic = latest.replace(/.*\b(?:for|about)\s+/i, '').trim() || 'topic'
      return materialsCards(topic, picks as never).cards
    }
  }
  if (names.some((name) => ['generate_plan', 'replan', 'explain_plan', 'check_in', 'upsert_topic'].includes(name))) {
    return pathOverviewCards(boot).cards
  }
  return pathOverviewCards(boot).cards
}

function shorten(text: string): string {
  if (!text) return ''
  const first = text.split(/\n+/)[0]?.trim() ?? ''
  return first.length > 160 ? `${first.slice(0, 157)}…` : first
}

async function templateAgent(text: string): Promise<AgentResult> {
  const lower = text.toLowerCase()
  if (/replan|redistribut/.test(lower)) {
    await runAllowlistedTool('replan', {})
    const boot = await getBootstrap()
    return { ...shortPathCards(boot, 'Replanned — remaining work redistributed with fresh materials.'), refresh: true }
  }
  if (/left|today|what.*(do|next)|remaining|progress|explain|summary|what.*(plan|path)|why.*(station|path)/.test(lower)) {
    return { ...pathOverviewCards(await getBootstrap()), refresh: false }
  }
  if (/\badd\b/.test(lower) && /topic|subject|course|class/.test(lower)) {
    const titleMatch = text.match(/["“](.+?)["”]/)
      ?? text.match(/\badd(?:\s+(?:a|the))?\s+topic\s+(.+?)(?:\s+due|\s+by|\s+weight|$)/i)
    const title = (titleMatch?.[1] ?? text.replace(/.*\badd(?:\s+(?:a|the))?\s+(?:topic|subject|course|class)\s+/i, ''))
      .replace(/\s+due\b.*$/i, '')
      .trim()
      .slice(0, 80)
    if (!title) {
      return {
        message: 'Name the subject to add.',
        cards: [{ type: 'actions', items: [{ label: 'Example', prompt: 'Add topic Statistics due 2026-12-20' }] }],
      }
    }
    const deadlineMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
    const boot = await getBootstrap()
    const deadline = deadlineMatch?.[1] ?? boot.student.topics[0]?.deadline ?? todayISO()
    await runAllowlistedTool('upsert_topic', { title, mastery: 40, deadline, weight: 5 })
    const after = await getBootstrap()
    if (!after.plan) await runAllowlistedTool('generate_plan', {})
    return { ...shortPathCards(await getBootstrap(), `Added “${title}” to the path.`), refresh: true }
  }
  if (/resource|material|reading|video|practice|find/.test(lower)) {
    const topic = text.replace(/.*\b(?:for|about)\s+/i, '').trim() || 'organic'
    const result = await runAllowlistedTool('find_resources', { topic }) as {
      catalogItemId: string
      title: string
      kind: string
      url: string
      blurb: string
      source: string
    }[]
    const cards = materialsCards(topic, result)
    const boot = await getBootstrap()
    const fromStation = materialCardsFromStations(boot.plan?.stations ?? [], topic)
    const first = cards.cards[0]
    if (
      fromStation?.type === 'materials'
      && first?.type === 'materials'
      && first.items.length === 0
    ) {
      return {
        message: `Materials already on your path for ${fromStation.topic}.`,
        cards: [fromStation],
        refresh: false,
      }
    }
    return { ...cards, refresh: false }
  }
  if (/generate|build|create.*(path|plan)|schedule|study path/.test(lower)) {
    await runAllowlistedTool('generate_plan', {})
    return { ...shortPathCards(await getBootstrap(), 'Path built for this week.'), refresh: true }
  }
  return {
    message: 'Ask what’s left today, find materials, or replan — Generate / Skip / Replan always work without chat.',
    cards: [
      {
        type: 'actions',
        items: [
          { label: 'What’s left today?', prompt: 'What’s left on today’s path?' },
          { label: 'Find organic materials', prompt: 'Find resources for organic chemistry' },
          { label: 'Replan', prompt: 'I skipped last night — replan' },
        ],
      },
    ],
  }
}
