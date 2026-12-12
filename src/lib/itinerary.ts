import { airportByCode } from '../data/airports'
import type { MealSlot, Trip, TripItem, TripPrivateInfo } from '../types'
import { cityLabelOfAirport } from './dayCity'
import { addDays, dateOn, dayCount } from './dates'
import { uid } from './id'

export type JourneyKind = 'direct' | 'layover' | 'connection'
export type JourneyRole = 'outbound' | 'return'

export type SegmentDraft = {
  flightNo: string
  fromCode: string
  toCode: string
  departDate: string
  departTime: string
  arriveDate: string
  arriveTime: string
}

export const MEAL_CLOCK: Record<'breakfast' | 'lunch' | 'dinner', string> = {
  breakfast: '08:00',
  lunch: '12:30',
  dinner: '18:30',
}

const MEAL_NAME: Record<'breakfast' | 'lunch' | 'dinner', string> = {
  breakfast: '조식',
  lunch: '중식',
  dinner: '석식',
}

const ROLE_LABEL: Record<JourneyRole, string> = {
  outbound: '출국',
  return: '귀국',
}

const KIND_LABEL: Record<JourneyKind, string> = {
  direct: '직항',
  layover: '경유',
  connection: '환승',
}

function stamp(date: string, time: string): string {
  return `${date}T${time || '00:00'}`
}

export function flightSpan(item: TripItem, trip: Trip): { start: string; end: string } | null {
  if (item.kind !== 'flight') return null
  const departDate = item.flight?.departDate || dateOn(trip.startDate, item.dayIndex)
  const departTime = item.time || '00:00'
  const arriveTime = item.flight?.arriveTime || departTime
  let arriveDate = item.flight?.arriveDate || departDate
  if (!item.flight?.arriveDate && arriveTime < departTime) arriveDate = addDays(departDate, 1)
  return { start: stamp(departDate, departTime), end: stamp(arriveDate, arriveTime) }
}

function covers(item: TripItem, trip: Trip, date: string, time: string): boolean {
  const span = flightSpan(item, trip)
  if (!span) return false
  const point = stamp(date, time)
  return point >= span.start && point <= span.end
}

function flightNote(item: TripItem): string {
  const no = item.flight?.flightNo || item.title
  return `기내식 · ${no}`
}

/** 비행 시간에 걸리면 조식·중식·석식을 기내식으로 채운다. 이미 음식점이 있으면 유지한다. */
export function syncInflightMeals(trip: Trip): Trip {
  const flights = trip.items.filter((item) => item.kind === 'flight')
  const days = dayCount(trip.startDate, trip.endDate)
  let items = trip.items.filter((item) => {
    if (item.kind !== 'meal' || item.title !== '기내식' || !item.mealSlot) return true
    const clock = MEAL_CLOCK[item.mealSlot as 'breakfast' | 'lunch' | 'dinner']
    if (!clock) return true
    const date = dateOn(trip.startDate, item.dayIndex)
    return flights.some((flight) => covers(flight, trip, date, clock))
  })

  for (let day = 0; day < days; day += 1) {
    const date = dateOn(trip.startDate, day)
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const clock = MEAL_CLOCK[slot]
      const flight = flights.find((item) => covers(item, trip, date, clock))
      const existing = items.find(
        (item) => item.kind === 'meal' && item.dayIndex === day && item.mealSlot === slot,
      )
      if (!flight) continue
      if (existing && existing.title !== '기내식') continue
      const next: TripItem = {
        id: existing?.id || uid('meal'),
        dayIndex: day,
        time: clock,
        kind: 'meal',
        mealSlot: slot,
        title: '기내식',
        place: flight.place,
        note: flightNote(flight),
        source: 'manual',
      }
      items = existing ? items.map((item) => (item.id === existing.id ? next : item)) : [...items, next]
    }
  }

  return { ...trip, items }
}

function segmentItem(
  tripStart: string,
  segment: SegmentDraft,
  role: JourneyRole,
  kind: JourneyKind,
  index: number,
  total: number,
): TripItem {
  const from = airportByCode(segment.fromCode)
  const to = airportByCode(segment.toCode)
  const fromCity = from ? cityLabelOfAirport(from) : segment.fromCode
  const toCity = to ? cityLabelOfAirport(to) : segment.toCode
  const leg = total > 1 ? ` ${index + 1}/${total}` : ''
  return {
    id: uid('flight'),
    dayIndex: Math.max(0, dayCount(tripStart, segment.departDate) - 1),
    time: segment.departTime,
    kind: 'flight',
    title: `${segment.flightNo || '항공'} ${fromCity} → ${toCity}`,
    place: `${segment.fromCode} ${segment.departTime} → ${segment.toCode} ${segment.arriveTime}`,
    note: `${ROLE_LABEL[role]} · ${KIND_LABEL[kind]}${leg}`,
    source: 'manual',
    flight: {
      flightNo: segment.flightNo,
      destination: to ? `${toCity} (${to.code})` : segment.toCode,
      arriveTime: segment.arriveTime,
      departDate: segment.departDate,
      arriveDate: segment.arriveDate,
      journey: role,
      journeyKind: kind,
    },
  }
}

export function buildTripFromSetup(input: {
  market: Trip['market']
  title: string
  outboundKind: JourneyKind
  outbound: SegmentDraft[]
  returnKind: JourneyKind
  inbound: SegmentDraft[]
  adults: number
  children: number
  infants: number
  privateInfo?: TripPrivateInfo
}): Trip {
  const outbound = (input.outboundKind === 'direct' ? input.outbound.slice(0, 1) : input.outbound).filter(
    (row) => row.fromCode && row.toCode && row.departDate,
  )
  const inbound = (input.returnKind === 'direct' ? input.inbound.slice(0, 1) : input.inbound).filter(
    (row) => row.fromCode && row.toCode && row.departDate,
  )
  const dates = [...outbound, ...inbound].flatMap((row) => [row.departDate, row.arriveDate].filter(Boolean))
  const startDate = dates.slice().sort()[0]
  const endDate = dates.slice().sort().slice(-1)[0] || startDate
  const lastOut = outbound[outbound.length - 1]
  const destAirport = lastOut ? airportByCode(lastOut.toCode) : undefined
  const destination =
    destAirport && destAirport.code !== 'ICN' && destAirport.code !== 'GMP'
      ? cityLabelOfAirport(destAirport)
      : ''
  const items = [
    ...outbound.map((row, index) =>
      segmentItem(startDate, row, 'outbound', input.outboundKind, index, outbound.length),
    ),
    ...inbound.map((row, index) =>
      segmentItem(startDate, row, 'return', input.returnKind, index, inbound.length),
    ),
  ]
  return syncInflightMeals({
    id: uid('trip'),
    title: input.title.trim() || destination || '새로운 여행',
    destination,
    startDate,
    endDate,
    adults: Math.max(1, input.adults),
    children: Math.max(0, input.children),
    infants: Math.max(0, input.infants),
    privateInfo: input.privateInfo,
    items,
    market: input.market,
    savedByUser: true,
  })
}

export type DayLine =
  | { type: 'heading'; key: string; title: string }
  | { type: 'placeholder'; key: string; slot: MealSlot; time: string; label: string }
  | { type: 'item'; key: string; item: TripItem; depth: number }

/** 오전(조식)·오후(중식)·저녁(석식) 소제목으로 나누고, 기내식 아래 항공은 한 단계 들여 둔다. */
export function dayLines(trip: Trip, dayIndex: number): DayLine[] {
  const date = dateOn(trip.startDate, dayIndex)
  const items = trip.items.filter((item) => item.dayIndex === dayIndex)
  const flights = trip.items.filter((item) => item.kind === 'flight')
  const nested = new Set<string>()
  for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
    const meal = items.find((item) => item.kind === 'meal' && item.mealSlot === slot && item.title === '기내식')
    if (!meal) continue
    const clock = meal.time || MEAL_CLOCK[slot]
    for (const flight of flights) {
      if (covers(flight, trip, date, clock)) nested.add(flight.id)
    }
  }

  function mealLine(slot: 'breakfast' | 'lunch' | 'dinner'): DayLine[] {
    const clock = MEAL_CLOCK[slot]
    const meal = items.find((item) => item.kind === 'meal' && item.mealSlot === slot)
    const cover = flights.filter((flight) => covers(flight, trip, date, meal?.time || clock))
    if (meal?.title === '기내식') cover.forEach((flight) => nested.add(flight.id))
    if (!meal) {
      return [{ type: 'placeholder', key: `ph-${slot}`, slot, time: clock, label: MEAL_NAME[slot] }]
    }
    const lines: DayLine[] = [{ type: 'item', key: meal.id, item: meal, depth: 1 }]
    if (meal.title === '기내식') {
      for (const flight of cover) lines.push({ type: 'item', key: `${meal.id}-${flight.id}`, item: flight, depth: 2 })
    }
    return lines
  }

  const loose = items
    .filter((item) => {
      if (nested.has(item.id)) return false
      if (item.kind === 'meal' && (item.mealSlot === 'breakfast' || item.mealSlot === 'lunch' || item.mealSlot === 'dinner')) {
        return false
      }
      return true
    })
    .sort((a, b) => a.time.localeCompare(b.time))

  const before = (from: string, to: string) =>
    loose
      .filter((item) => item.time >= from && item.time < to)
      .map((item) => ({ type: 'item' as const, key: item.id, item, depth: 1 }))

  return [
    { type: 'heading', key: 'morning', title: '오전' },
    ...before('00:00', MEAL_CLOCK.breakfast),
    ...mealLine('breakfast'),
    ...before(MEAL_CLOCK.breakfast, MEAL_CLOCK.lunch),
    { type: 'heading', key: 'afternoon', title: '오후' },
    ...mealLine('lunch'),
    ...before(MEAL_CLOCK.lunch, MEAL_CLOCK.dinner),
    { type: 'heading', key: 'evening', title: '저녁' },
    ...mealLine('dinner'),
    ...before(MEAL_CLOCK.dinner, '24:00'),
  ]
}
