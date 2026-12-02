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
      max_tokens: 900,
      system: `You are Masar, a friendly daily study companion for ${boot.student.name}.
Today is ${todayISO()}. Horizon ${boot.student.horizonDays}d. Block ${boot.student.blockMinutes}m.
Topics: ${boot.student.topics.map((t) => `${t.title} (mastery ${t.mastery}, due ${t.deadline}, weight ${t.weight})`).join('; ') || 'none'}.
Open stations: ${boot.plan?.stations.filter((s) => s.status === 'planned').length ?? 0}.

Answer freely: motivation, how to study a topic, what to do tonight, deadlines, mastery advice, or casual questions about the path.
When the user needs schedule/data changes or catalog links, call allowlisted tools — never invent URLs or stations.
Keep replies conversational (2–5 short sentences). The UI may also show structured cards.`,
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
      const cards = toolNames.length ? await cardsFromToolHistory(toolNames, collected, latest) : undefined
      return {
        message: text || 'Happy to help — ask about today, a topic, or say replan.',
        cards,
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

async function templateAgent(text: string): Promise<AgentResult> {
  const lower = text.toLowerCase()
  const boot = await getBootstrap()

  if (/replan|redistribut/.test(lower)) {
    await runAllowlistedTool('replan', {})
    return { ...shortPathCards(await getBootstrap(), 'Replanned — remaining work redistributed with fresh materials.'), refresh: true }
  }

  if (/left|today|what.*(do|next)|remaining|progress|explain|summary|what.*(plan|path)|why.*(station|path)|show.*(plan|path|week)/.test(lower)) {
    return { ...pathOverviewCards(boot), refresh: false }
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
        message: 'Name the subject to add — e.g. “Add topic Statistics due 2026-12-20”.',
        cards: [{ type: 'actions', items: [{ label: 'Example add', prompt: 'Add topic Statistics due 2026-12-20' }] }],
      }
    }
    const deadlineMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
    const deadline = deadlineMatch?.[1] ?? boot.student.topics[0]?.deadline ?? todayISO()
    await runAllowlistedTool('upsert_topic', { title, mastery: 40, deadline, weight: 5 })
    if (!(await getBootstrap()).plan) await runAllowlistedTool('generate_plan', {})
    return { ...shortPathCards(await getBootstrap(), `Added “${title}” to the path.`), refresh: true }
  }

  if (/resource|material|reading|video|practice|find|link|watch|read about/.test(lower)) {
    const topic = text.replace(/.*\b(?:for|about)\s+/i, '').trim() || boot.student.topics[0]?.title || 'organic'
    const result = await runAllowlistedTool('find_resources', { topic }) as {
      catalogItemId: string
      title: string
      kind: string
      url: string
      blurb: string
      source: string
    }[]
    const matched = materialsCards(topic, result)
    if (matched.cards.some((card) => card.type === 'materials' && card.items.length > 0)) {
      return { ...matched, refresh: false }
    }
    const fromStation = materialCardsFromStations(boot.plan?.stations ?? [], topic)
    if (fromStation) {
      return {
        message: `Materials already on your path for ${fromStation.topic}.`,
        cards: [fromStation],
        refresh: false,
      }
    }
    return { ...matched, refresh: false }
  }

  if (/generate|build|create.*(path|plan)|schedule|study path/.test(lower)) {
    await runAllowlistedTool('generate_plan', {})
    return { ...shortPathCards(await getBootstrap(), 'Path built for this week.'), refresh: true }
  }

  // Free-form help without forcing a tool dump.
  const openToday = boot.plan?.stations.filter((s) => s.date === todayISO() && s.status === 'planned') ?? []
  const topics = boot.student.topics.map((t) => t.title).join(', ') || 'no topics yet'
  const next = openToday[0]

  if (/how|should|advice|tip|focus|priority|hard|stuck|motivat|tired|help|hello|hi\b|hey|thanks|who|what are you/.test(lower)) {
    const lines = [
      next
        ? `I’d start with ${next.topic.title} (${next.minutes}m) — it’s next on today’s path.`
        : openToday.length === 0
          ? 'Today looks clear. Peek at Coming up, or replan if you skipped earlier.'
          : `You still have ${openToday.length} open block(s) today.`,
      `You’re tracking: ${topics}.`,
      /motivat|tired|stuck/.test(lower)
        ? 'Do one short block, mark it done, then decide if you continue — momentum beats perfect plans.'
        : 'Ask me for materials on a topic, to replan, or what’s left today — or just tell me how the week feels.',
    ]
    return {
      message: lines.join(' '),
      cards: [
        {
          type: 'actions',
          items: [
            { label: 'What’s left today?', prompt: 'What’s left on today’s path?' },
            ...(boot.student.topics[0]
              ? [{ label: `Materials · ${boot.student.topics[0].title}`, prompt: `Find resources for ${boot.student.topics[0].title}` }]
              : []),
            { label: 'Replan', prompt: 'I skipped some stations — replan' },
            { label: 'Build path', prompt: 'Generate my study path for this week' },
          ],
        },
      ],
    }
  }

  // Deadline / mastery style questions
  if (/due|deadline|mastery|weight|topic/.test(lower)) {
    const list = boot.student.topics
      .map((t) => `${t.title}: due ${t.deadline}, mastery ${t.mastery}%, priority ${t.weight}/10`)
      .join(' · ')
    return {
      message: list
        ? `Here’s your topic load: ${list}. Want materials for one of them, or a replan?`
        : 'No topics yet — open Setup and add a subject, or ask me to add one.',
      cards: pathOverviewCards(boot).cards,
    }
  }

  return {
    message: next
      ? `Next up is ${next.topic.title} for ${next.minutes}m. I can also find materials, replan, explain the week, or talk through how to study — ask anything.`
      : 'Ask anything about your path — what’s left, study tips, materials, deadlines, or say replan. Generate / Skip / Replan buttons always work without chat.',
    cards: [
      {
        type: 'actions',
        items: [
          { label: 'What’s left today?', prompt: 'What’s left on today’s path?' },
          { label: 'Study tip for tonight', prompt: 'I’m tired — what should I focus on tonight?' },
          { label: 'Find materials', prompt: `Find resources for ${boot.student.topics[0]?.title ?? 'organic chemistry'}` },
          { label: 'Replan', prompt: 'I skipped last night — replan' },
        ],
      },
    ],
  }
}
