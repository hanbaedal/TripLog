import type { ItemKind, MealSlot, TransportMode, TripItem } from '../types'
import { addMinutes } from './placeLeg'

export function defaultDuration(kind: ItemKind, mealSlot?: MealSlot, mode?: TransportMode): number {
  if (kind === 'sight') return 90
  if (kind === 'shopping') return 60
  if (kind === 'meal') {
    if (mealSlot === 'breakfast') return 40
    if (mealSlot === 'lunch' || mealSlot === 'dinner') return 60
    if (mealSlot === 'latenight') return 30
    return 20
  }
  if (kind === 'transport') {
    if (mode === 'walk') return 20
    if (mode === 'taxi' || mode === 'rentalcar') return 25
    if (mode === 'subway' || mode === 'bus' || mode === 'train') return 40
    return 30
  }
  if (kind === 'flight') return 0
  if (kind === 'hotel') return 60
  if (kind === 'reserve') return 30
  return 30
}

function clockMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

function setupGroundArrival(item: TripItem): string | null {
  if (item.kind !== 'transport' || (item.note !== '출발' && item.note !== '귀가')) return null
  const match = /→\s*.+\s+(\d{1,2}:\d{2})\s*$/.exec(item.place || '')
  return match ? match[1].padStart(5, '0') : null
}

export function itemDuration(item: TripItem): number {
  if (typeof item.durationMinutes === 'number' && item.durationMinutes > 0) return item.durationMinutes
  const groundEnd = setupGroundArrival(item)
  if (groundEnd) {
    const start = clockMinutes(item.time)
    const end = clockMinutes(groundEnd)
    if (start != null && end != null) {
      const diff = end - start
      if (diff === 0) return defaultDuration(item.kind, item.mealSlot, item.transportMode)
      return diff > 0 ? diff : diff + 24 * 60
    }
  }
  if (item.title === '기내식') return 30
  if (item.kind === 'flight' && item.flight?.arriveTime) {
    const start = clockMinutes(item.time)
    const end = clockMinutes(item.flight.arriveTime)
    if (start != null && end != null) {
      const diff = end - start
      return diff > 0 ? diff : diff + 24 * 60
    }
  }
  return defaultDuration(item.kind, item.mealSlot, item.transportMode)
}

export function itemEnd(item: TripItem): string {
  if (item.kind === 'flight' && item.flight?.arriveTime) return item.flight.arriveTime
  const minutes = itemDuration(item)
  if (!minutes) return ''
  return addMinutes(item.time, minutes)
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes))
  const hour = Math.floor(safe / 60)
  const minute = safe % 60
  if (hour && minute) return `${hour}시간 ${minute}분`
  if (hour) return `${hour}시간`
  return `${minute}분`
}

/** 카드용. 시작·끝 시각은 왼쪽 열에 둔다. */
export function formatItemSpan(item: TripItem): string {
  const minutes = itemDuration(item)
  if (!minutes) return ''
  return formatDuration(minutes)
}

export function formatItemRange(item: TripItem): string {
  const minutes = itemDuration(item)
  if (!minutes) return item.time
  return `${item.time}–${itemEnd(item)} (${formatDuration(minutes)})`
}

/** 같은 날 일정 중 가장 늦은 끝 시각. 다음 일정의 시작이다. */
export function nextStartOnDay(items: TripItem[], dayIndex: number): string | null {
  const rows = items.filter(
    (item) => item.dayIndex === dayIndex && item.time && !(item.kind === 'meal' && item.title === '기내식'),
  )
  if (!rows.length) return null
  let latest: number | null = null
  for (const item of rows) {
    const start = clockMinutes(item.time)
    if (start == null) continue
    const endClock = clockMinutes(itemEnd(item))
    let end = endClock ?? start
    if (end < start) end += 24 * 60
    if (latest == null || end > latest) latest = end
  }
  if (latest == null) return null
  const clock = latest % (24 * 60)
  return `${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`
}

function formatClock(minutes: number): string {
  return addMinutes('00:00', minutes)
}

/** 추천 식사가 고정된 항공 시간과 겹치면 항공이 끝난 뒤 시작한다. */
export function afterOverlappingFlights(items: TripItem[], dayIndex: number, time: string, duration: number): string {
  let start = clockMinutes(time)
  if (start == null) return time
  const flights = items
    .filter((item) => item.dayIndex === dayIndex && item.kind === 'flight' && clockMinutes(item.time) != null)
    .sort((a, b) => clockMinutes(a.time)! - clockMinutes(b.time)!)
  for (const flight of flights) {
    const from = clockMinutes(flight.time)!
    const to = from + itemDuration(flight)
    if (from < start + duration && to > start) start = to
  }
  return start < 24 * 60 ? formatClock(start) : time
}

/** 추가한 일정과 겹치는 뒤 일정을 순서대로 미룬다. 항공 시간은 유지한다. */
export function shiftOverlappingAfter(items: TripItem[], anchorId: string): TripItem[] {
  const anchor = items.find((item) => item.id === anchorId)
  if (!anchor) return items
  const anchorStart = clockMinutes(anchor.time)
  if (anchorStart == null) return items
  let cursor = anchorStart + itemDuration(anchor)
  const changes = new Map<string, string>()
  const following = items
    .filter((item) => {
      if (item.dayIndex !== anchor.dayIndex || item.id === anchor.id) return false
      if (item.kind === 'meal' && item.title === '기내식') return false
      const start = clockMinutes(item.time)
      return start != null && start >= anchorStart
    })
    .sort((a, b) => clockMinutes(a.time)! - clockMinutes(b.time)!)

  for (const item of following) {
    const start = clockMinutes(item.time)!
    if (start >= cursor) break
    if (item.kind === 'flight') {
      cursor = Math.max(cursor, start + itemDuration(item))
      continue
    }
    if (cursor >= 24 * 60) break
    changes.set(item.id, formatClock(cursor))
    cursor += itemDuration(item)
  }
  if (!changes.size) return items
  return items.map((item) => (changes.has(item.id) ? { ...item, time: changes.get(item.id)! } : item))
}
