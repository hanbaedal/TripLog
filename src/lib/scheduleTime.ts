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
  return 0
}

function clockMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function itemDuration(item: TripItem): number {
  if (typeof item.durationMinutes === 'number' && item.durationMinutes > 0) return item.durationMinutes
  if (item.kind === 'flight' && item.flight?.arriveTime) {
    const start = clockMinutes(item.time)
    const end = clockMinutes(item.flight.arriveTime)
    if (start != null && end != null && end > start) return end - start
  }
  return defaultDuration(item.kind, item.mealSlot, item.transportMode)
}

export function itemEnd(item: TripItem): string {
  const minutes = itemDuration(item)
  if (!minutes) return item.time
  return addMinutes(item.time, minutes)
}

/** 카드용. 시작 시각은 왼쪽 열에 이미 있다. */
export function formatItemSpan(item: TripItem): string {
  const minutes = itemDuration(item)
  if (!minutes) return ''
  return `끝 ${itemEnd(item)} · ${minutes}분`
}

export function formatItemRange(item: TripItem): string {
  const minutes = itemDuration(item)
  if (!minutes) return item.time
  return `${item.time}–${itemEnd(item)} (${minutes}분)`
}

/** 같은 날 일정 중 가장 늦은 끝 시각. 다음 일정의 시작이다. */
export function nextStartOnDay(items: TripItem[], dayIndex: number): string | null {
  const rows = items.filter((item) => item.dayIndex === dayIndex && item.time)
  if (!rows.length) return null
  return rows.map(itemEnd).sort().at(-1) || null
}
