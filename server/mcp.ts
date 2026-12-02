import { runAllowlistedTool } from './toolRunner.ts'
import { MASAR_TOOLS } from './tools.ts'

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: unknown }

export async function handleMcp(rpc: Rpc): Promise<unknown> {
  const id = rpc.id ?? null
  if (rpc.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'masar', version: '0.3.0' },
      },
    }
  }
  if (rpc.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MASAR_TOOLS.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.input_schema,
        })),
      },
    }
  }
  if (rpc.method === 'tools/call') {
    const params = (rpc.params && typeof rpc.params === 'object') ? rpc.params as { name?: string; arguments?: unknown } : {}
    try {
      const result = await runAllowlistedTool(String(params.name ?? ''), params.arguments ?? {})
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        },
      }
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: error instanceof Error ? error.message : 'Tool failed' },
      }
    }
  }
  if (rpc.method === 'notifications/initialized' || rpc.method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }
}
