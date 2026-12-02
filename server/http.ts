import type { IncomingMessage, ServerResponse } from 'node:http'
import { runAgent, type AgentRequest } from './agent.ts'
import { handleMcp } from './mcp.ts'

export function outlookClientId(): string {
  return process.env.MS_CLIENT_ID || process.env.VITE_MS_CLIENT_ID || ''
}

export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = req.url ?? ''
  const path = url.split('?')[0] ?? ''
  if (!path.startsWith('/api/') && path !== '/mcp') return false

  if (req.method === 'GET' && path === '/api/health') {
    json(res, 200, {
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
      outlook: Boolean(outlookClientId()),
      outlookClientId: outlookClientId(),
      mcp: '/mcp',
    })
    return true
  }
  if (req.method === 'POST' && path === '/api/agent') {
    const body = await readJson(req) as AgentRequest
    if (!body || !Array.isArray(body.messages) || !body.state) {
      json(res, 400, { error: 'Send messages and the current calendar state.' })
      return true
    }
    const result = await runAgent(body)
    json(res, 200, result)
    return true
  }
  if (path === '/mcp') {
    if (req.method === 'GET') {
      json(res, 200, { name: 'masar', mcp: true, transport: 'json-rpc POST' })
      return true
    }
    if (req.method === 'POST') {
      const body = await readJson(req)
      json(res, 200, handleMcp(body && typeof body === 'object' ? body : {}))
      return true
    }
  }
  json(res, 404, { error: 'Not found' })
  return true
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
