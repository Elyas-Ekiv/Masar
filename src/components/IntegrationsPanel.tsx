import { useState } from 'react'

type Integration = {
  id: string
  name: string
  category: string
  blurb: string
  accent: string
  mark: string
  status: 'available' | 'soon' | 'beta'
}

const APPS: Integration[] = [
  {
    id: 'outlook',
    name: 'Microsoft Outlook',
    category: 'Calendar',
    blurb: 'Pull free evenings from Outlook so Masar plans around real meetings.',
    accent: '#0078d4',
    mark: 'Ou',
    status: 'soon',
  },
  {
    id: 'google-cal',
    name: 'Google Calendar',
    category: 'Calendar',
    blurb: 'Sync busy blocks and keep study stations off double-booked hours.',
    accent: '#4285f4',
    mark: 'G',
    status: 'soon',
  },
  {
    id: 'apple-cal',
    name: 'Apple Calendar',
    category: 'Calendar',
    blurb: 'Import iCloud events and protect focus time already on your Mac or iPhone.',
    accent: '#ff3b30',
    mark: '',
    status: 'soon',
  },
  {
    id: 'canvas',
    name: 'Canvas LMS',
    category: 'Coursework',
    blurb: 'Pull assignment due dates into topics so the path tracks your courses.',
    accent: '#e72429',
    mark: 'Cv',
    status: 'soon',
  },
  {
    id: 'moodle',
    name: 'Moodle',
    category: 'Coursework',
    blurb: 'Mirror module deadlines and course materials into Masar topics.',
    accent: '#f98012',
    mark: 'Md',
    status: 'soon',
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'Notes',
    blurb: 'Attach reading notes and syllabus pages to the stations that need them.',
    accent: '#111111',
    mark: 'N',
    status: 'beta',
  },
  {
    id: 'onenote',
    name: 'OneNote',
    category: 'Notes',
    blurb: 'Link class notebooks so each station opens the right page.',
    accent: '#7719aa',
    mark: 'On',
    status: 'soon',
  },
  {
    id: 'todoist',
    name: 'Todoist',
    category: 'Tasks',
    blurb: 'Push open stations as tasks, or pull homework into tonight’s path.',
    accent: '#e44332',
    mark: 'Td',
    status: 'soon',
  },
  {
    id: 'slack',
    name: 'Slack',
    category: 'Reminders',
    blurb: 'Get a quiet ping when today’s next station is due.',
    accent: '#4a154b',
    mark: 'Sl',
    status: 'soon',
  },
  {
    id: 'teams',
    name: 'Microsoft Teams',
    category: 'Reminders',
    blurb: 'Surface study reminders beside your class channels.',
    accent: '#5059c9',
    mark: 'Tm',
    status: 'soon',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    category: 'Focus',
    blurb: 'Start a focus playlist when you mark a station as in progress.',
    accent: '#1db954',
    mark: 'Sp',
    status: 'beta',
  },
  {
    id: 'drive',
    name: 'Google Drive',
    category: 'Files',
    blurb: 'Pin PDFs and slides from Drive onto the matching study station.',
    accent: '#0f9d58',
    mark: 'Dr',
    status: 'soon',
  },
]

type IntegrationsPanelProps = {
  onToast?: (message: string) => void
}

export function IntegrationsPanel({ onToast }: IntegrationsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [connected, setConnected] = useState<Record<string, boolean>>({})

  function connect(app: Integration) {
    if (busyId) return
    setBusyId(app.id)
    onToast?.(`Connecting to ${app.name}…`)
    window.setTimeout(() => {
      setBusyId(null)
      setConnected((current) => ({ ...current, [app.id]: true }))
      onToast?.(
        app.status === 'beta'
          ? `${app.name} preview linked — live sync ships in a later release.`
          : `${app.name} is listed for Masar — real OAuth connects soon.`,
      )
      window.setTimeout(() => {
        setConnected((current) => {
          const next = { ...current }
          delete next[app.id]
          return next
        })
      }, 4200)
    }, 1100)
  }

  const categories = [...new Set(APPS.map((app) => app.category))]

  return (
    <section className="integrations" aria-label="Integrations">
      <header className="integrations-head">
        <p className="eyebrow">Connect Masar</p>
        <h1>Integrations</h1>
        <p className="path-lede">
          Plug calendars, coursework, notes, and focus apps into your study path.
          These cards match the real connectors we’re building — tap Connect for a preview; live OAuth isn’t wired yet.
        </p>
      </header>

      {categories.map((category) => (
        <div key={category} className="integrations-group">
          <h2>{category}</h2>
          <div className="integrations-grid">
            {APPS.filter((app) => app.category === category).map((app) => {
              const isBusy = busyId === app.id
              const isOn = Boolean(connected[app.id])
              return (
                <article key={app.id} className={`integration-card${isOn ? ' is-connected' : ''}`}>
                  <div className="integration-top">
                    <span className="integration-mark" style={{ background: app.accent }} aria-hidden="true">
                      {app.mark}
                    </span>
                    <div>
                      <h3>{app.name}</h3>
                      <p className="integration-status">
                        {isOn ? 'Preview connected' : app.status === 'beta' ? 'Beta preview' : 'Coming soon'}
                      </p>
                    </div>
                  </div>
                  <p className="integration-blurb">{app.blurb}</p>
                  <button
                    type="button"
                    className={isOn ? 'btn-secondary btn-small' : 'btn-primary btn-small'}
                    disabled={Boolean(busyId)}
                    onClick={() => connect(app)}
                  >
                    {isBusy ? 'Connecting…' : isOn ? 'Connected' : 'Connect'}
                  </button>
                </article>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}
