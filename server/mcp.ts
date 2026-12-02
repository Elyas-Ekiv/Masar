import { MASAR_TOOLS } from './tools.ts'

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: unknown }

export function handleMcp(rpc: Rpc): unknown {
  const id = rpc.id ?? null
  if (rpc.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'masar', version: '0.2.0' },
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
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{
          type: 'text',
          text: 'Call this tool through the Masar agent chat so it can write to the open calendar.',
        }],
      },
    }
  }
  if (rpc.method === 'notifications/initialized' || rpc.method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }
}
