import { useState, type FormEvent } from 'react'
import { addDays } from '../lib/dates.ts'
import { parseIcs } from '../lib/ics.ts'
import { connectOutlook, disconnectOutlook, fetchOutlookEvents, outlookAccount, outlookConfigured } from '../lib/outlook.ts'
import type { CalendarEvent, McpServer } from '../types.ts'

type ConnectSheetProps = {
  today: string
  events: CalendarEvent[]
  mcpServers: McpServer[]
  onEvents: (events: CalendarEvent[]) => void
  onMcp: (servers: McpServer[]) => void
}

export function ConnectSheet({ today, events, mcpServers, onEvents, onMcp }: ConnectSheetProps) {
  const [note, setNote] = useState('')
  const [mcpName, setMcpName] = useState('')
  const [mcpUrl, setMcpUrl] = useState('')
  const connected = Boolean(outlookAccount()) || events.some((event) => event.source === 'outlook')

  async function fromOutlook() {
    setNote('Opening Outlook…')
    try {
      await connectOutlook()
      const items = await fetchOutlookEvents(today, addDays(today, 28))
      const rest = events.filter((event) => event.source !== 'outlook')
      onEvents([...rest, ...items])
      setNote(items.length === 0 ? 'Outlook is connected. No busy events in the next four weeks.' : `${items.length} Outlook events are on the calendar.`)
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Outlook could not connect.')
    }
  }

  async function fromFile(file: File) {
    const text = await file.text()
    const items = parseIcs(text)
    const rest = events.filter((event) => event.source !== 'ics')
    onEvents([...rest, ...items])
    setNote(items.length === 0 ? 'That file had no events I could read.' : `${items.length} events from the calendar file.`)
  }

  function addMcp(event: FormEvent) {
    event.preventDefault()
    try {
      const url = new URL(mcpUrl.trim())
      if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol')
      onMcp([...mcpServers, { id: crypto.randomUUID(), name: mcpName.trim() || url.hostname, url: url.toString() }])
      setMcpName('')
      setMcpUrl('')
      setNote('That MCP server is on the agent.')
    } catch {
      setNote('Use a full http or https MCP URL.')
    }
  }

  return (
    <div className="connect">
      <p className="sheet-lede">
        Outlook meetings sit on the same calendar. Masar keeps study time out of those hours. MCP servers become extra tools the agent can call.
      </p>

      <section className="section">
        <h3 className="kicker">Outlook</h3>
        {outlookConfigured() ? (
          <button type="button" className="btn-primary" onClick={() => void fromOutlook()}>
            {connected ? 'Refresh Outlook' : 'Connect Outlook'}
          </button>
        ) : (
          <p className="quiet">Add MS_CLIENT_ID in Dokploy (or .env locally) for a live Outlook sign-in, or drop an .ics export below. Outlook: File → Save calendar.</p>
        )}
        <label className="file-label">
          Import .ics
          <input
            type="file"
            accept=".ics,text/calendar"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void fromFile(file)
            }}
          />
        </label>
        {connected && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              void disconnectOutlook()
              onEvents(events.filter((event) => event.source !== 'outlook'))
              setNote('Outlook is off this calendar.')
            }}
          >
            Disconnect Outlook
          </button>
        )}
      </section>

      <section className="section">
        <h3 className="kicker">MCP</h3>
        <p className="quiet">Masar already speaks MCP at /mcp. Add another server if the agent should use it.</p>
        <ul className="pin-list">
          <li>
            <a href="/mcp" target="_blank" rel="noreferrer">Masar MCP</a>
            <span>/mcp</span>
          </li>
          {mcpServers.map((server) => (
            <li key={server.id}>
              <span>{server.name}</span>
              <span>{server.url}</span>
              <button type="button" onClick={() => onMcp(mcpServers.filter((item) => item.id !== server.id))}>Remove</button>
            </li>
          ))}
        </ul>
        <form className="link-form" onSubmit={addMcp}>
          <input value={mcpName} onChange={(event) => setMcpName(event.target.value)} placeholder="Name" />
          <input value={mcpUrl} onChange={(event) => setMcpUrl(event.target.value)} placeholder="https://…/mcp" required />
          <button className="btn-secondary" type="submit">Add server</button>
        </form>
      </section>
      {note && <p className="banner">{note}</p>}
    </div>
  )
}
