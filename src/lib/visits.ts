import { api, apiUrl, getToken } from './remote'
import type { Market } from '../types'

const VISITOR_KEY = 'triplog.visitor'

export type VisitDayRow = {
  day: string
  count: number
  guest?: number
  member?: number
  supervisor?: number
  loggedIn?: number
  uv?: number
}

export type VisitStats = {
  days: number
  total: number
  today: number
  loggedIn: number
  guest: number
  member?: number
  supervisor?: number
  todayUv?: number
  uv7d?: number
  uv30d?: number
  allTimePv?: number
  allTimeUv?: number
  loggedInAll?: number
  byDay: VisitDayRow[]
  byView: { view: string; label: string; count: number }[]
  byMarket: { market: string; label: string; count: number }[]
  byPath?: { path: string; count: number }[]
}

function getVisitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY) || ''
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID().replace(/-/g, '')
          : `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

let sessionQueue = Promise.resolve()

function enqueueSession(task: () => Promise<void>): Promise<void> {
  sessionQueue = sessionQueue.then(task, task)
  return sessionQueue
}

export async function startVisitSession(): Promise<void> {
  await enqueueSession(async () => {
    try {
      await api('/visits/session/start', { method: 'POST' })
    } catch {
      /* ignore */
    }
  })
}

export async function pingVisitSession(): Promise<void> {
  await enqueueSession(async () => {
    try {
      await api('/visits/session/ping', { method: 'POST' })
    } catch {
      /* ignore */
    }
  })
}

export function pingVisitSessionOnHide(): void {
  const token = getToken()
  if (!token) return
  void enqueueSession(async () => {
    try {
      await fetch(apiUrl('/api/visits/session/ping'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      })
    } catch {
      /* ignore */
    }
  })
}

export function leaveVisitSession(): void {
  const token = getToken()
  if (!token) return
  void enqueueSession(async () => {
    try {
      await fetch(apiUrl('/api/visits/session/leave'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      })
    } catch {
      /* ignore */
    }
  })
}

export async function trackVisit(view: string, market: Market): Promise<void> {
  try {
    await api('/visits', {
      method: 'POST',
      body: JSON.stringify({
        view,
        market,
        path: typeof window !== 'undefined' ? window.location.pathname : '',
        visitorId: getVisitorId(),
      }),
    })
  } catch {
    /* ignore tracking errors */
  }
}

export async function fetchVisitStats(days = 30): Promise<VisitStats> {
  return api<VisitStats>(`/visits/stats?days=${days}`)
}
