import type { Trip, TripItem } from '../types'
import {
  BUDGET_KINDS,
  KIND_LABEL,
  MEAL_LABEL,
  SHOPPING_LABEL,
  TRANSPORT_LABEL,
  formatBudgetVsActual,
  krw,
  summarize,
} from './costs'
import { budgetKindForItem } from './tripItem'
import { itemActual, itemBudget } from './tripItem'
import { dayCount, dateOn, formatLong, formatRange } from './dates'
import { formatItemRange } from './scheduleTime'

export type GuideRow = {
  time?: string
  label: string
  detail: string
  cost: string
  total?: boolean
}

export type GuideBlock = {
  kicker?: string
  title: string
  paragraphs: string[]
  rows?: GuideRow[]
}

export type Guidebook = {
  cover: {
    brand: string
    title: string
    destination: string
    range: string
    people: string
    slogans: string[]
  }
  blocks: GuideBlock[]
}

function sortedDay(items: TripItem[], dayIndex: number): TripItem[] {
  return items
    .filter((item) => item.dayIndex === dayIndex)
    .sort((a, b) => a.time.localeCompare(b.time))
}

function rowCost(item: TripItem): string {
  const budget = itemBudget(item)
  const actual = itemActual(item)
  if (actual != null) return formatBudgetVsActual(budget, actual, true)
  return budget ? `예산 ${krw(budget)}` : '—'
}

function dayMoneyTotals(items: TripItem[]): { budget: number; actual: number; hasActual: boolean } {
  let budget = 0
  let actual = 0
  let hasActual = false
  for (const item of items) {
    if (!budgetKindForItem(item)) continue
    budget += itemBudget(item)
    const spent = itemActual(item)
    if (spent != null) {
      actual += spent
      hasActual = true
    }
  }
  return { budget, actual, hasActual }
}

function itemDetail(item: TripItem): string {
  const bits: string[] = []
  if (item.kind === 'meal' && item.mealSlot) bits.push(MEAL_LABEL[item.mealSlot])
  if (item.actualPeople) bits.push(`집행 ${item.actualPeople}명`)
  if (item.kind === 'shopping' && item.shoppingType) {
    bits.push(SHOPPING_LABEL[item.shoppingType] ?? item.shoppingType)
  }
  if (item.kind === 'transport' && item.transportMode) {
    bits.push(TRANSPORT_LABEL[item.transportMode] ?? item.transportMode)
  }
  if (item.place) bits.push(item.place)
  if (item.subtitle) bits.push(item.subtitle)
  if (item.note) bits.push(item.note)
  return bits.join(' · ') || KIND_LABEL[item.kind]
}

function objectMarker(word: string): '을' | '를' {
  const ch = word.trim().slice(-1)
  if (!ch) return '을'
  const code = ch.charCodeAt(0)
  if (code < 0xac00 || code > 0xd7a3) return '을'
  return (code - 0xac00) % 28 === 0 ? '를' : '을'
}

function dayParagraph(items: TripItem[]): string {
  if (items.length === 0) {
    return '이 날은 아직 비어 있습니다. 플래너에서 일정만 넣으면 안내서 문장이 자동으로 채워집니다.'
  }

  const chunks: string[] = []
  const flights = items.filter((i) => i.kind === 'flight')
  const hotels = items.filter((i) => i.kind === 'hotel')
  const meals = items.filter((i) => i.kind === 'meal')
  const sights = items.filter((i) => i.kind === 'sight')
  const shops = items.filter((i) => i.kind === 'shopping')
  const moves = items.filter((i) => i.kind === 'transport')
  const reserves = items.filter((i) => i.kind === 'reserve')

  if (flights.length) {
    chunks.push(
      `항공은 ${flights.map((f) => `${f.time} ${f.title}`).join(', ')}입니다.`,
    )
  }
  if (moves.length) {
    chunks.push(
      `이동은 ${moves.map((m) => `${m.title}${m.place ? ` (${m.place})` : ''}`).join(', ')}로 이어집니다.`,
    )
  }
  if (sights.length) {
    const names = sights.map((s) => s.title).join(', ')
    chunks.push(`관광은 ${names}${objectMarker(names)} 중심으로 돕니다.`)
  }
  if (shops.length) {
    const names = shops.map((s) => s.title).join(', ')
    chunks.push(`쇼핑은 ${names}${objectMarker(names)} 들릅니다.`)
  }
  if (meals.length) {
    const mealText = meals
      .map((m) => {
        const slot = m.mealSlot ? MEAL_LABEL[m.mealSlot] : '식사'
        return `${slot} ${m.title}`
      })
      .join(', ')
    chunks.push(`식사는 ${mealText}입니다.`)
  }
  if (hotels.length) {
    chunks.push(`숙소는 ${hotels.map((h) => h.title).join(', ')}입니다.`)
  }
  if (reserves.length) {
    chunks.push(`예비비는 ${reserves.map((item) => item.title).join(', ')}입니다.`)
  }

  return chunks.join(' ')
}

export function buildGuidebook(trip: Trip): Guidebook {
  const days = dayCount(trip.startDate, trip.endDate)
  const nights = days - 1
  const summary = summarize(trip)
  const peopleText = `성인 ${trip.adults}명${trip.children ? ` · 소아 ${trip.children}명` : ''}${trip.infants ? ` · 유아 ${trip.infants}명` : ''} · 총 ${(trip.adults || 0) + (trip.children || 0) + (trip.infants || 0)}명`

  const overview: string[] = [
    `${trip.destination || '여행지'} ${nights}박 ${days}일 일정입니다. ${peopleText}`,
    `예산 합계 ${krw(summary.total)} · 1인당 예산 ${krw(summary.perPerson)} · 하루 평균 예산 ${krw(summary.perDay)}.`,
    summary.actualItemCount
      ? `집행 합계 ${krw(summary.actualTotal)} · 1인당 집행 ${krw(summary.actualPerPerson)} · ${formatBudgetVsActual(summary.total, summary.actualTotal, true)}.`
      : '집행 금액은 플래너 일정에 「실제 비용」을 입력하면 아래 표에 함께 나옵니다.',
    '항공·호텔·끼니·관광·쇼핑·교통을 하루 타임라인에 모아 두면, 아래 안내서는 그 기록에서 바로 만들어집니다.',
  ]

  const byDaySort = (a: TripItem, b: TripItem) => a.dayIndex - b.dayIndex || a.time.localeCompare(b.time)
  const flights = trip.items.filter((i) => budgetKindForItem(i) === 'flight').sort(byDaySort)
  const transportItems = trip.items.filter((i) => budgetKindForItem(i) === 'transport').sort(byDaySort)
  const hotels = trip.items.filter((i) => i.kind === 'hotel')

  const blocks: GuideBlock[] = [
    {
      kicker: 'Overview',
      title: '여행 한눈에',
      paragraphs: overview,
    },
    {
      kicker: 'Flights',
      title: '항공',
      paragraphs: flights.length
        ? ['출도착 시간과 편명을 여정 카드에서 그대로 가져왔습니다.']
        : ['아직 항공 일정이 없습니다. 플래너에서 편명을 넣으면 이 칸이 채워집니다.'],
      rows: flights.map((f) => ({
        time: `${f.dayIndex + 1}일차 ${formatItemRange(f)}`,
        label: f.title,
        detail: itemDetail(f),
        cost: rowCost(f),
      })),
    },
    {
      kicker: 'Transport',
      title: '교통 (현지 이동)',
      paragraphs: transportItems.length
        ? ['항공과 별도로, 기차·버스·택시·렌터카 등 현지 이동만 모았습니다.']
        : ['교통 일정이 없습니다. 플래너의 「교통」에서 추가할 수 있습니다.'],
      rows: transportItems.map((m) => ({
        time: `${m.dayIndex + 1}일차 ${formatItemRange(m)}`,
        label: m.title,
        detail: itemDetail(m),
        cost: rowCost(m),
      })),
    },
    {
      kicker: 'Stay',
      title: '호텔 · 숙소',
      paragraphs: hotels.length
        ? ['숙박은 Track My Stay — 머무는 곳을 일정에 붙여 밤마다 확인할 수 있습니다.']
        : ['숙소가 아직 없습니다. 체크인 정보를 넣으면 안내서에 주소와 비용이 함께 실립니다.'],
      rows: hotels.map((h) => ({
        time: `${h.dayIndex + 1}일차 ${formatItemRange(h)}`,
        label: h.title,
        detail: itemDetail(h),
        cost: rowCost(h),
      })),
    },
  ]

  for (let i = 0; i < days; i++) {
    const items = sortedDay(trip.items, i)
    const dayMoney = dayMoneyTotals(items)
    blocks.push({
      kicker: `Day ${i + 1}`,
      title: `${i + 1}일차 · ${formatLong(dateOn(trip.startDate, i))}`,
      paragraphs: [dayParagraph(items)],
      rows: [
        ...items.map((item) => ({
          time: formatItemRange(item),
          label: item.title,
          detail: itemDetail(item),
          cost: rowCost(item),
        })),
        {
          time: '',
          label: `${i + 1}일차 소계`,
          detail: dayMoney.hasActual ? '해당 일차 일정 합계' : '집행 미입력 항목은 예산만 합산',
          cost: formatBudgetVsActual(dayMoney.budget, dayMoney.actual, dayMoney.hasActual),
          total: true,
        },
      ],
    })
  }

  const dayRows: GuideRow[] = []
  let tripBudget = 0
  let tripActual = 0
  let tripHasActual = false
  for (let i = 0; i < days; i++) {
    const items = sortedDay(trip.items, i)
    const dayMoney = dayMoneyTotals(items)
    tripBudget += dayMoney.budget
    tripActual += dayMoney.actual
    if (dayMoney.hasActual) tripHasActual = true
    dayRows.push({
      time: `${i + 1}일차`,
      label: formatLong(dateOn(trip.startDate, i)),
      detail: dayMoney.hasActual ? '' : '집행 미입력',
      cost: formatBudgetVsActual(dayMoney.budget, dayMoney.actual, dayMoney.hasActual),
    })
  }
  dayRows.push({
    label: '일차 합계',
    detail: '',
    cost: formatBudgetVsActual(tripBudget, tripActual, tripHasActual),
    total: true,
  })

  blocks.push({
    kicker: 'By day',
    title: '일차별 예산 · 집행',
    paragraphs: ['날짜별로 일정에 넣은 예산·집행을 합친 표입니다.'],
    rows: dayRows,
  })

  const mealSlots = ['breakfast', 'lunch', 'dinner', 'snack', 'drink', 'alcohol'] as const
  let mealBudgetSum = 0
  let mealActualSum = 0
  let mealHasActual = false
  const mealRows: GuideRow[] = mealSlots.map((slot) => {
    const budget = summary.byMeal[slot]
    const actual = summary.byMealActual[slot]
    mealBudgetSum += budget
    mealActualSum += actual
    if (actual > 0) mealHasActual = true
    return {
      label: MEAL_LABEL[slot],
      detail: actual > 0 ? '' : budget > 0 ? '집행 미입력' : '—',
      cost:
        budget > 0 || actual > 0
          ? formatBudgetVsActual(budget, actual, actual > 0)
          : '—',
    }
  })
  mealRows.push({
    label: '식사 합계',
    detail: '',
    cost: formatBudgetVsActual(mealBudgetSum, mealActualSum, mealHasActual),
    total: true,
  })

  blocks.push({
    kicker: 'Meals',
    title: '식사 · 예산과 집행',
    paragraphs: ['조·중·석·야·간식별 예산(계획)과 집행(실제)을 함께 보여 줍니다.'],
    rows: mealRows,
  })

  const kindRows: GuideRow[] = BUDGET_KINDS.map((kind) => {
    const budget = summary.byKindBudget[kind]
    const actual = summary.byKindActual[kind]
    const hasActual = actual > 0
    return {
      label: KIND_LABEL[kind],
      detail: hasActual ? '' : budget > 0 ? '집행 미입력' : '—',
      cost:
        budget > 0 || hasActual
          ? formatBudgetVsActual(budget, actual, hasActual)
          : '—',
    }
  })
  kindRows.push({
    label: '총 합계',
    detail: summary.actualItemCount ? '전체 일정 기준' : '집행 일부 미입력 시 예산 위주',
    cost: formatBudgetVsActual(summary.total, summary.actualTotal, summary.actualItemCount > 0),
    total: true,
  })

  blocks.push({
    kicker: 'Budget',
    title: '예산 · 집행 (분류별)',
    paragraphs: [
      '형식: 예산 (계획) − 집행 (실제) = 차액. +는 초과 집행, −는 절약입니다.',
      '집행 금액은 플래너 각 항목의 「실제 비용」 합계입니다.',
    ],
    rows: kindRows,
  })

  blocks.push(
    trip.notes?.trim()
      ? {
          kicker: 'Notes',
          title: '참고사항',
          paragraphs: [trip.notes.trim()],
        }
      : {
          kicker: 'Notes',
          title: '챙길 것',
          paragraphs: [
            '여권, 항공 모바일 보딩패스, 숙소 바우처, 교통패스, 충전기, 상비약, 여행자보험 증서를 출발 전날 한 번 더 확인하세요.',
            '현지에서 일정이 바뀌면 플래너만 고치면 이 안내서도 다시 만들 수 있습니다.',
          ],
        },
  )

  return {
    cover: {
      brand: 'triplog.my',
      title: trip.title,
      destination: trip.destination || '나만의 여행',
      range: formatRange(trip.startDate, trip.endDate),
      people: peopleText,
      slogans: [
        'Map My Journey, Track My Stay.',
        '我的专属旅行足迹。',
        '나의 여정을 그리고, 숙소를 기록하다.',
      ],
    },
    blocks,
  }
}
