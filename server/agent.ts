import Anthropic from '@anthropic-ai/sdk'
import { explainPlan, getBootstrap } from './domain/planService.ts'
import { runAllowlistedTool } from './toolRunner.ts'
import { MASAR_TOOLS } from './tools.ts'

export type AgentRequest = {
  messages: { role: 'user' | 'assistant'; text: string }[]
}

export type AgentResult = {
  message: string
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

  const messages: Anthropic.Messages.MessageParam[] = input.messages.map((message) => ({
    role: message.role,
    content: message.text,
  }))

  for (let round = 0; round < 4; round += 1) {
    const response = await client.messages.create({
      model,
      max_tokens: 1200,
      system: `You are Masar, a study-path companion.
Student: ${boot.student.name}. Horizon ${boot.student.horizonDays} days. Block ${boot.student.blockMinutes}m.
Topics: ${boot.student.topics.map((t) => `${t.title} (mastery ${t.mastery}, due ${t.deadline}, weight ${t.weight})`).join('; ') || 'none'}
Plan stations: ${boot.plan?.stations.length ?? 0}.
Only use allowlisted tools. Never invent URLs or schedule slots yourself — call generate_plan, replan, find_resources, check_in, or explain_plan.
Keep replies short and concrete.`,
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
      return { message: text || 'Done.', refresh }
    }

    const toolResults: Anthropic.Messages.ToolResultBlockParam[] = []
    for (const use of toolUses) {
      try {
        const result = await runAllowlistedTool(use.name, use.input)
        refresh = true
        toolResults.push({
          type: 'tool_result',
          tool_use_id: use.id,
          content: JSON.stringify(result).slice(0, 6000),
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

  return { message: 'I updated the study path.', refresh: true }
}

async function templateAgent(text: string): Promise<AgentResult> {
  const lower = text.toLowerCase()
  if (/replan|redistribut/.test(lower)) {
    await runAllowlistedTool('replan', {})
    return { message: 'I replanned the path and re-attached materials to each station.', refresh: true }
  }
  if (/explain|summary|what.*(plan|path)|why.*(station|path)/.test(lower)) {
    return { message: await explainPlan(), refresh: false }
  }
  if (/resource|material|reading|video|practice|find/.test(lower)) {
    const topic = text.replace(/.*\b(?:for|about)\s+/i, '').trim() || 'organic'
    const result = await runAllowlistedTool('find_resources', { topic })
    return {
      message: `Here are catalog matches (no invented links): ${JSON.stringify(result)}`,
      refresh: false,
    }
  }
  if (/generate|build|create.*(path|plan)|schedule|study path/.test(lower)) {
    await runAllowlistedTool('generate_plan', {})
    return { message: 'I built this week’s stations from your topics, mastery, deadlines, and free evenings.', refresh: true }
  }
  return {
    message: 'I can generate a path, replan after check-ins, find catalog materials, or explain the plan. Add ANTHROPIC_API_KEY for full Claude chat — the Generate / Skip / Replan buttons always work either way.',
    refresh: false,
  }
}
