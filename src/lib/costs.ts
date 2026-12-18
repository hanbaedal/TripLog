import type { ItemKind, MealSlot, ShoppingType, Trip, TripItem } from '../types'
import { dayCount } from './dates'
import { budgetKindForItem, itemActual, itemBudget } from './tripItem'

/** 예산 표·막대 순서 — 항공과 교통을 붙여 구분한다. */
export const BUDGET_KINDS: ItemKind[] = ['flight', 'transport', 'hotel', 'meal', 'sight', 'shopping', 'reserve']

export const KIND_LABEL: Record<ItemKind, string> = {
  flight: '항공',
  hotel: '호텔',
  meal: '식사',
  sight: '관광',
  transport: '교통',
  shopping: '쇼핑',
  reserve: '예비비',
}

export const MEAL_LABEL: Record<MealSlot, string> = {
  breakfast: '조식',
  lunch: '중식',
  dinner: '석식',
  latenight: '간식',
  snack: '간식',
  drink: '음료',
  alcohol: '주류',
}

/** 조식·중식·석식은 함께 낸 총액, 간식·음료·주류는 1인 금액. */
export function mealIsShared(slot?: MealSlot): boolean {
  return slot === 'breakfast' || slot === 'lunch' || slot === 'dinner'
}

export const TRANSPORT_LABEL: Record<string, string> = {
  train: '기차',
  subway: '전철',
  bus: '버스',
  tourbus: '투어버스',
  ferry: '페리',
  taxi: '택시',
  rentalcar: '렌터카',
  car: '택시',
  walk: '도보',
  other: '기타',
}

export const SHOPPING_TYPES: { slug: ShoppingType; label: string }[] = [
  { slug: 'dutyfree', label: '면세점' },
  { slug: 'mall', label: '복합쇼핑몰' },
  { slug: 'outlet', label: '아울렛' },
  { slug: 'market', label: '전통시장' },
  { slug: 'nightmarket', label: '야시장' },
  { slug: 'supermarket', label: '대형마트' },
  { slug: 'street', label: '쇼핑거리' },
]

export const SHOPPING_LABEL: Record<ShoppingType, string> = {
  dutyfree: '면세점',
  mall: '복합쇼핑몰',
  outlet: '아울렛',
  market: '전통시장',
  nightmarket: '야시장',
  supermarket: '대형마트',
  street: '쇼핑거리',
}

export function krw(n: number): string {
  return `${new Intl.NumberFormat('ko-KR').format(Math.round(n))}원`
}

export function formatVariance(delta: number): string {
  if (!delta) return '±0'
  const sign = delta > 0 ? '+' : '−'
  return `${sign}${krw(Math.abs(delta)).replace('원', '')}`
}

/** 안내서·요약용: 예산 − 집행 = 차액 한 줄 */
export function formatBudgetVsActual(budget: number, actual: number, hasActual: boolean): string {
  if (!budget && !actual && !hasActual) return '—'
  if (!hasActual) return `예산 ${krw(budget)}`
  const delta = actual - budget
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  const tail = delta ? `${sign}${krw(Math.abs(delta)).replace('원', '')}` : '0'
  return `예산 ${krw(budget)} − 집행 ${krw(actual)} = ${tail}`
}

export type CostUnit = 'person' | 'shared' | 'room' | 'taxi' | 'vehicle'

export type SettlementLine = {
  id: string
  label: string
  depth: 0 | 1
  budget: number
  actual: number
  hasActual: boolean
  variance: number
}

export function partySize(trip: Pick<Trip, 'adults' | 'children'>): number {
  return Math.max(1, (trip.adults || 0) + (trip.children || 0))
}

export function costUnit(item: TripItem): CostUnit {
  const kind = budgetKindForItem(item)
  if (kind === 'hotel') return 'room'
  if (kind === 'meal') return mealIsShared(item.mealSlot) ? 'shared' : 'person'
  if (kind === 'transport') {
    const mode = item.transportMode
    if (mode === 'taxi') return 'taxi'
    if (mode === 'rentalcar' || mode === 'tourbus') return 'vehicle'
    return 'person'
  }
  return 'person'
}

/** 입력 금액을 1인 예산·집행으로 바꾼다. 참여 인원은 성인+소아. */
export function perPersonAmount(amount: number, unit: CostUnit, people: number): number {
  const head = Math.max(1, people)
  if (!amount) return 0
  if (unit === 'person') return amount
  if (unit === 'room') return amount / 2
  if (unit === 'shared' || unit === 'vehicle') return amount / head
  const cars = head <= 4 ? 1 : Math.ceil(head / 4)
  return (amount * cars) / head
}

function tripAmount(amount: number, unit: CostUnit, people: number): number {
  return Math.round(perPersonAmount(amount, unit, people) * Math.max(1, people))
}

export function summarize(trip: Trip) {
  const people = partySize(trip)
  const days = dayCount(trip.startDate, trip.endDate)
  const nights = Math.max(0, days - 1)
  const byKindBudget: Record<ItemKind, number> = {
    flight: 0,
    hotel: 0,
    meal: 0,
    sight: 0,
    transport: 0,
    shopping: 0,
    reserve: 0,
  }
  const byKindActual: Record<ItemKind, number> = {
    flight: 0,
    hotel: 0,
    meal: 0,
    sight: 0,
    transport: 0,
    shopping: 0,
    reserve: 0,
  }
  const byMeal: Record<MealSlot, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    latenight: 0,
    snack: 0,
    drink: 0,
    alcohol: 0,
  }
  const byMealActual: Record<MealSlot, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    latenight: 0,
    snack: 0,
    drink: 0,
    alcohol: 0,
  }
  const byDay = Array.from({ length: days }, () => 0)
  const buckets = new Map<string, { budget: number; actual: number; compared: number; hasActual: boolean }>()
  const bucket = (id: string) => {
    const found = buckets.get(id)
    if (found) return found
    const next = { budget: 0, actual: 0, compared: 0, hasActual: false }
    buckets.set(id, next)
    return next
  }
  let actualItemCount = 0
  let perPersonBudget = 0
  let perPersonActual = 0
  let comparedBudget = 0

  for (const item of trip.items) {
    const kind = budgetKindForItem(item)
    if (!kind) continue
    const unit = costUnit(item)
    const budgetEach = perPersonAmount(itemBudget(item), unit, people)
    const budgetTrip = tripAmount(itemBudget(item), unit, people)
    perPersonBudget += budgetEach
    byKindBudget[kind] += budgetTrip
    const row = bucket(settlementKey(item, kind))
    row.budget += budgetTrip
    const actual = itemActual(item)
    if (actual != null) {
      const actualEach = perPersonAmount(actual, unit, people)
      const actualTrip = tripAmount(actual, unit, people)
      perPersonActual += actualEach
      byKindActual[kind] += actualTrip
      row.actual += actualTrip
      row.compared += budgetTrip
      row.hasActual = true
      actualItemCount += 1
      comparedBudget += budgetTrip
    }
    if (kind === 'meal') {
      const slot = item.mealSlot && item.mealSlot in byMeal ? item.mealSlot : 'snack'
      byMeal[slot] += budgetTrip
      if (actual != null) byMealActual[slot] += tripAmount(actual, unit, people)
    }
    if (item.dayIndex >= 0 && item.dayIndex < days) byDay[item.dayIndex] += budgetTrip
  }

  const total = Object.values(byKindBudget).reduce((sum, value) => sum + value, 0)
  const actualTotal = Object.values(byKindActual).reduce((sum, value) => sum + value, 0)
  const byKindVariance = (Object.keys(byKindBudget) as ItemKind[]).reduce(
    (acc, kind) => {
      acc[kind] = byKindActual[kind] > 0 ? byKindActual[kind] - byKindBudget[kind] : 0
      return acc
    },
    {} as Record<ItemKind, number>,
  )
  const lines = settlementLines(buckets)

  return {
    total,
    actualTotal,
    actualItemCount,
    variance: actualItemCount ? actualTotal - comparedBudget : 0,
    people,
    perPerson: Math.round(perPersonBudget),
    actualPerPerson: actualItemCount ? Math.round(perPersonActual) : 0,
    perDay: days ? Math.round(total / days) : 0,
    byKind: byKindBudget,
    byKindBudget,
    byKindActual,
    byKindVariance,
    byMeal,
    byMealActual,
    byDay,
    days,
    nights,
    lines,
  }
}

function settlementKey(item: TripItem, kind: ItemKind): string {
  if (kind === 'flight') return 'flight'
    if (kind === 'transport') return item.transportMode || 'other'
  if (kind === 'meal') {
    if (item.mealSlot === 'latenight') return 'snack'
    return item.mealSlot || 'snack'
  }
  return kind
}

function settlementLines(
  buckets: Map<string, { budget: number; actual: number; compared: number; hasActual: boolean }>,
): SettlementLine[] {
  const groups: { id: string; label: string; children: [string, string][] }[] = [
    {
      id: 'transport',
      label: '교통비',
      children: [
        ['flight', '항공'],
        ['train', '기차'],
        ['subway', '전철'],
        ['bus', '버스'],
        ['ferry', '배'],
        ['taxi', '택시'],
        ['tourbus', '투어버스'],
        ['rentalcar', '렌터카'],
        ['walk', '도보'],
        ['other', '기타'],
      ],
    },
    { id: 'hotel', label: '호텔', children: [] },
    {
      id: 'meal',
      label: '식비',
      children: [
        ['breakfast', '조식'],
        ['lunch', '중식'],
        ['dinner', '석식'],
        ['snack', '간식'],
        ['drink', '음료'],
        ['alcohol', '주류'],
      ],
    },
    { id: 'sight', label: '관광', children: [] },
    { id: 'shopping', label: '쇼핑', children: [] },
    { id: 'reserve', label: '예비비', children: [] },
  ]
  const read = (id: string) => buckets.get(id) || { budget: 0, actual: 0, compared: 0, hasActual: false }
  const lines: SettlementLine[] = []
  for (const group of groups) {
    const own = group.children.length ? { budget: 0, actual: 0, compared: 0, hasActual: false } : read(group.id)
    const children = group.children.map(([id, label]) => ({ id, label, row: read(id) }))
    for (const child of children) {
      own.budget += child.row.budget
      own.actual += child.row.actual
      own.compared += child.row.compared
      own.hasActual = own.hasActual || child.row.hasActual
    }
    if (!own.budget && !own.actual) continue
    lines.push({
      id: group.id,
      label: group.label,
      depth: 0,
      budget: own.budget,
      actual: own.actual,
      hasActual: own.hasActual,
      variance: own.hasActual ? own.actual - own.compared : 0,
    })
    for (const child of children) {
      if (!child.row.budget && !child.row.actual) continue
      lines.push({
        id: `${group.id}-${child.id}`,
        label: child.label,
        depth: 1,
        budget: child.row.budget,
        actual: child.row.actual,
        hasActual: child.row.hasActual,
        variance: child.row.hasActual ? child.row.actual - child.row.compared : 0,
      })
    }
  }
  return lines
}
