import type { IncomingMessage, ServerResponse } from 'node:http'
import { runAgent, type AgentRequest } from './agent.ts'
import {
  checkIn,
  generatePlan,
  getBootstrap,
  releaseAndReplan,
  removeTopic,
  replan,
  saveDayPulse,
  updateProfile,
  upsertTopic,
} from './domain/planService.ts'
import { handleMcp } from './mcp.ts'
import { runAllowlistedTool } from './toolRunner.ts'

export function outlookClientId(): string {
  return process.env.MS_CLIENT_ID || process.env.VITE_MS_CLIENT_ID || ''
}

export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = req.url ?? ''
  const path = url.split('?')[0] ?? ''
  if (!path.startsWith('/api/') && path !== '/mcp') return false

  try {
    if (req.method === 'GET' && path === '/api/health') {
      json(res, 200, {
        anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
        outlook: Boolean(outlookClientId()),
        outlookClientId: outlookClientId(),
        mcp: '/mcp',
      })
      return true
    }
    if (req.method === 'GET' && path === '/api/bootstrap') {
      json(res, 200, await getBootstrap())
      return true
    }
    if (req.method === 'POST' && path === '/api/profile') {
      json(res, 200, { student: await updateProfile(await readJson(req) as never) })
      return true
    }
    if (req.method === 'POST' && path === '/api/topics') {
      json(res, 200, await upsertTopic(await readJson(req) as never))
      return true
    }
    if (req.method === 'DELETE' && path.startsWith('/api/topics/')) {
      const id = decodeURIComponent(path.slice('/api/topics/'.length))
      json(res, 200, await removeTopic(id))
      return true
    }
    if (req.method === 'POST' && path === '/api/plan/generate') {
      json(res, 200, { plan: await generatePlan() })
      return true
    }
    if (req.method === 'POST' && path === '/api/plan/replan') {
      json(res, 200, { plan: await replan() })
      return true
    }
    if (req.method === 'POST' && path === '/api/plan/release-replan') {
      json(res, 200, { plan: await releaseAndReplan() })
      return true
    }
    if (req.method === 'POST' && path === '/api/plan/pulse') {
      const body = await readJson(req) as { feel?: 'light' | 'steady' | 'heavy'; note?: string }
      if (!body.feel) {
        json(res, 400, { error: 'feel required' })
        return true
      }
      json(res, 200, { plan: await saveDayPulse({ feel: body.feel, note: body.note }) })
      return true
    }
    if (req.method === 'POST' && path === '/api/stations/check-in') {
      const body = await readJson(req) as { stationId?: string; status?: 'done' | 'skipped' | 'planned' }
      if (!body.stationId || !body.status) {
        json(res, 400, { error: 'stationId and status required' })
        return true
      }
      json(res, 200, { plan: await checkIn(body.stationId, body.status) })
      return true
    }
    if (req.method === 'POST' && path === '/api/tools/run') {
      const body = await readJson(req) as { name?: string; arguments?: unknown }
      json(res, 200, { result: await runAllowlistedTool(String(body.name ?? ''), body.arguments ?? {}) })
      return true
    }
    if (req.method === 'POST' && path === '/api/agent') {
      const body = await readJson(req) as AgentRequest
      if (!body || !Array.isArray(body.messages)) {
        json(res, 400, { error: 'Send messages.' })
        return true
      }
      json(res, 200, await runAgent(body))
      return true
    }
    if (path === '/mcp') {
      if (req.method === 'GET') {
        json(res, 200, { name: 'masar', mcp: true, transport: 'json-rpc POST', tools: 'allowlisted' })
        return true
      }
      if (req.method === 'POST') {
        const body = await readJson(req)
        json(res, 200, await handleMcp(body && typeof body === 'object' ? body : {}))
        return true
      }
    }
    json(res, 404, { error: 'Not found' })
    return true
  } catch (error) {
    const status = typeof (error as { status?: number }).status === 'number'
      ? (error as { status: number }).status
      : 500
    json(res, status, { error: error instanceof Error ? error.message : 'Server error' })
    return true
  }
}

function json(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Length', Buffer.byteLength(payload))
  res.end(payload)
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
}
