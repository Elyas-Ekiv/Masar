import { PublicClientApplication, type AccountInfo } from '@azure/msal-browser'
import { toISODate } from './dates.ts'
import type { CalendarEvent } from '../types.ts'

const SCOPES = ['Calendars.Read', 'User.Read']

let app: PublicClientApplication | null = null
let starting: Promise<void> | null = null
let clientId = String(import.meta.env.VITE_MS_CLIENT_ID ?? '')

export function setOutlookClientId(id: string) {
  if (id === clientId) return
  clientId = id
  app = null
  starting = null
}

export function outlookConfigured(): boolean {
  return Boolean(clientId)
}

function client(): PublicClientApplication {
  if (!app) {
    app = new PublicClientApplication({
      auth: {
        clientId,
        authority: 'https://login.microsoftonline.com/common',
        redirectUri: window.location.origin,
      },
      cache: { cacheLocation: 'localStorage' },
    })
  }
  return app
}

async function ready(): Promise<PublicClientApplication> {
  const instance = client()
  starting ??= instance.initialize()
  await starting
  return instance
}

export async function connectOutlook(): Promise<AccountInfo> {
  const instance = await ready()
  const result = await instance.loginPopup({ scopes: SCOPES })
  if (!result.account) throw new Error('Outlook signed in without an account.')
  instance.setActiveAccount(result.account)
  return result.account
}

export function outlookAccount(): AccountInfo | null {
  return app?.getActiveAccount() ?? app?.getAllAccounts()[0] ?? null
}

export async function disconnectOutlook(): Promise<void> {
  const instance = await ready()
  const account = outlookAccount()
  if (account) await instance.logoutPopup({ account })
}

export async function fetchOutlookEvents(from: string, to: string): Promise<CalendarEvent[]> {
  const instance = await ready()
  const account = outlookAccount() ?? instance.getAllAccounts()[0]
  if (!account) throw new Error('Connect Outlook first.')
  instance.setActiveAccount(account)
  const token = await instance.acquireTokenSilent({ scopes: SCOPES, account }).catch(() =>
    instance.acquireTokenPopup({ scopes: SCOPES, account }),
  )
  const start = `${from}T00:00:00`
  const end = `${to}T23:59:59`
  const url = `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${encodeURIComponent(start)}&endDateTime=${encodeURIComponent(end)}&$top=80&$select=subject,start,end,isAllDay,showAs`
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token.accessToken}` } })
  if (!response.ok) throw new Error('Outlook calendar could not be read.')
  const payload = await response.json() as {
    value?: { id?: string; subject?: string; isAllDay?: boolean; showAs?: string; start?: { dateTime?: string }; end?: { dateTime?: string } }[]
  }
  const events: CalendarEvent[] = []
  for (const item of payload.value ?? []) {
    if (item.showAs === 'free') continue
    const startAt = item.start?.dateTime ? new Date(item.start.dateTime) : null
    const endAt = item.end?.dateTime ? new Date(item.end.dateTime) : null
    if (!startAt || Number.isNaN(startAt.getTime())) continue
    const minutes = item.isAllDay
      ? 4 * 60
      : Math.max(15, Math.round(((endAt?.getTime() ?? startAt.getTime() + 3_600_000) - startAt.getTime()) / 60_000))
    events.push({
      id: `outlook:${item.id ?? `${toISODate(startAt)}:${item.subject}`}`,
      title: item.subject || 'Outlook',
      date: toISODate(startAt),
      minutes: Math.min(8 * 60, minutes),
      source: 'outlook',
      start: item.isAllDay ? undefined : `${String(startAt.getHours()).padStart(2, '0')}:${String(startAt.getMinutes()).padStart(2, '0')}`,
    })
  }
  return events
}
