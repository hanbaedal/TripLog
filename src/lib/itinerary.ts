import { airportByCode, airportForMarket } from '../data/airports'
import type { MealSlot, TransportMode, Trip, TripItem, TripPrivateInfo } from '../types'
import { cityLabelOfAirport } from './dayCity'
import { addDays, dateOn, dayCount } from './dates'
import { uid } from './id'

export type JourneyKind = 'direct' | 'layover' | 'connection'
export type JourneyRole = 'outbound' | 'return'

export type LayoverStop = {
  code: string
  arriveDate: string
  arriveTime: string
  departDate: string
  departTime: string
}

export type SegmentDraft = {
  flightNo: string
  fromCode: string
  toCode: string
  departDate: string
  departTime: string
  arriveDate: string
  arriveTime: string
  layovers: LayoverStop[]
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

const ROLE_LABEL_KR: Record<JourneyRole, string> = {
  outbound: '출발',
  return: '귀가',
}

export type SetupTransport = 'car' | 'subway' | 'bus' | 'train' | 'flight'

export const SETUP_TRANSPORT_LABEL: Record<SetupTransport, string> = {
  car: '자차',
  subway: '지하철',
  bus: '고속버스',
  train: '기차',
  flight: '항공',
}

const GROUND_MODE: Record<Exclude<SetupTransport, 'flight'>, TransportMode> = {
  car: 'rentalcar',
  subway: 'subway',
  bus: 'bus',
  train: 'train',
}

export type GroundLeg = {
  from: string
  to: string
  departDate: string
  departTime: string
  arriveDate: string
  arriveTime: string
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

export function journeyKindOf(segments: SegmentDraft[]): JourneyKind {
  const rows = segments.filter((row) => row.fromCode && row.toCode)
  if (rows.length > 1) return 'connection'
  if (rows.some((row) => row.layovers.length > 0)) return 'layover'
  return 'direct'
}

function viaLabel(segment: SegmentDraft): string {
  return segment.layovers
    .map((stop) => {
      const airport = airportByCode(stop.code)
      return airport ? cityLabelOfAirport(airport) : stop.code
    })
    .filter(Boolean)
    .join('·')
}

function segmentItem(
  tripStart: string,
  segment: SegmentDraft,
  role: JourneyRole,
  kind: JourneyKind,
  index: number,
  total: number,
  market?: Trip['market'],
): TripItem {
  const from = airportForMarket(segment.fromCode, market)
  const to = airportForMarket(segment.toCode, market)
  const fromCity = from ? cityLabelOfAirport(from) : segment.fromCode
  const toCity = to ? cityLabelOfAirport(to) : segment.toCode
  const leg = total > 1 ? ` ${index + 1}/${total}` : ''
  const via = viaLabel(segment)
  const viaCodes = segment.layovers.map((stop) => stop.code).filter(Boolean).join(' → ')
  const place = viaCodes
    ? `${segment.fromCode} ${segment.departTime} → ${viaCodes} → ${segment.toCode} ${segment.arriveTime}`
    : `${segment.fromCode} ${segment.departTime} → ${segment.toCode} ${segment.arriveTime}`
  const kindNote = via ? `${KIND_LABEL[kind]}${leg} · 경유 ${via}` : `${KIND_LABEL[kind]}${leg}`
  return {
    id: uid('flight'),
    dayIndex: Math.max(0, dayCount(tripStart, segment.departDate) - 1),
    time: segment.departTime,
    kind: 'flight',
    title: `${segment.flightNo || '항공'} ${fromCity} → ${toCity}`,
    place,
    note: `${(market === 'kr' ? ROLE_LABEL_KR : ROLE_LABEL)[role]} · ${kindNote}`,
    source: 'manual',
    flight: {
      flightNo: segment.flightNo,
      fromCode: segment.fromCode,
      destination: to ? `${toCity} (${to.code})` : segment.toCode,
      arriveTime: segment.arriveTime,
      departDate: segment.departDate,
      arriveDate: segment.arriveDate,
      journey: role,
      journeyKind: kind,
      layovers: segment.layovers,
    },
  }
}

function usableSegments(segments: SegmentDraft[]): SegmentDraft[] {
  return segments.filter((row) => row.fromCode && row.toCode && row.departDate)
}

export function applyFlightSetup(
  base: Trip | null,
  input: {
    market: Trip['market']
    title: string
    coverPhotoId?: string
    outbound: SegmentDraft[]
    inbound: SegmentDraft[]
    privateInfo?: Trip['privateInfo']
    notes?: string
    setupTransport?: Trip['setupTransport']
  },
): Trip {
  const outbound = usableSegments(input.outbound)
  const inbound = usableSegments(input.inbound)
  const outboundKind = journeyKindOf(outbound)
  const returnKind = journeyKindOf(inbound)
  const dates = [...outbound, ...inbound].flatMap((row) => [row.departDate, row.arriveDate].filter(Boolean))
  const startDate = dates.slice().sort()[0] || base?.startDate || ''
  const endDate = dates.slice().sort().slice(-1)[0] || startDate
  const lastOut = outbound[outbound.length - 1]
  const destAirport = lastOut ? airportForMarket(lastOut.toCode, input.market) : undefined
  const destination =
    destAirport && (input.market === 'kr' || (destAirport.code !== 'ICN' && destAirport.code !== 'GMP'))
      ? cityLabelOfAirport(destAirport)
      : base?.destination || ''
  const flights = [
    ...outbound.map((row, index) =>
      segmentItem(startDate, row, 'outbound', outboundKind, index, outbound.length, input.market),
    ),
    ...inbound.map((row, index) =>
      segmentItem(startDate, row, 'return', returnKind, index, inbound.length, input.market),
    ),
  ]
  const span = dayCount(startDate, endDate)
  const kept = (base?.items || [])
    .filter((item) => !isSetupSkeleton(item))
    .map((item) => ({ ...item, dayIndex: Math.min(item.dayIndex, Math.max(0, span - 1)) }))
  const cover = (input.coverPhotoId || '').trim()
  return syncInflightMeals({
    id: base?.id || uid('trip'),
    title: input.title.trim() || destination || '새로운 여행',
    destination,
    startDate,
    endDate,
    adults: Math.max(1, base?.adults || 2),
    children: Math.max(0, base?.children || 0),
    infants: Math.max(0, base?.infants || 0),
    privateInfo: input.privateInfo ?? base?.privateInfo,
    notes: input.notes ?? base?.notes,
    items: [...flights, ...kept],
    market: input.market || base?.market,
    savedByUser: true,
    publishedSampleId: base?.publishedSampleId,
    shareId: base?.shareId,
    coverPhotoId: cover || undefined,
    setupTransport: input.setupTransport ?? base?.setupTransport,
  })
}

function isSetupSkeleton(item: TripItem): boolean {
  if (item.kind === 'flight' && (item.flight?.journey === 'outbound' || item.flight?.journey === 'return')) return true
  return item.kind === 'transport' && (item.note === '출발' || item.note === '귀가')
}

function groundItem(tripStart: string, leg: GroundLeg, role: JourneyRole, mode: Exclude<SetupTransport, 'flight'>): TripItem {
  const label = SETUP_TRANSPORT_LABEL[mode]
  return {
    id: uid('move'),
    dayIndex: Math.max(0, dayCount(tripStart, leg.departDate) - 1),
    time: leg.departTime,
    kind: 'transport',
    transportMode: GROUND_MODE[mode],
    title: `${label} ${leg.from} → ${leg.to}`,
    place: `${leg.from} ${leg.departTime} → ${leg.to} ${leg.arriveTime}`,
    note: ROLE_LABEL_KR[role],
    source: 'manual',
  }
}

export function groundLegsFromTrip(trip: Trip): { outbound: GroundLeg | null; inbound: GroundLeg | null } {
  const read = (note: string): GroundLeg | null => {
    const item = trip.items.find((row) => row.kind === 'transport' && row.note === note)
    if (!item) return null
    const [from = '', rest = ''] = (item.title || '').split('→').map((part) => part.trim())
    const fromPlace = from.replace(/^(자차|지하철|고속버스|기차)\s+/, '')
    const departDate = dateOn(trip.startDate, item.dayIndex)
    const arriveMatch = (item.place || '').match(/→\s*.+\s+(\d{2}:\d{2})\s*$/)
    return {
      from: fromPlace,
      to: rest,
      departDate,
      departTime: item.time || '09:00',
      arriveDate: note === '귀가' ? trip.endDate : departDate,
      arriveTime: arriveMatch?.[1] || '12:00',
    }
  }
  return { outbound: read('출발'), inbound: read('귀가') }
}

export function applyGroundSetup(
  base: Trip | null,
  input: {
    market: Trip['market']
    title: string
    coverPhotoId?: string
    mode: Exclude<SetupTransport, 'flight'>
    outbound: GroundLeg
    inbound: GroundLeg
    notes?: string
  },
): Trip {
  const dates = [input.outbound.departDate, input.outbound.arriveDate, input.inbound.departDate, input.inbound.arriveDate]
    .filter(Boolean)
    .sort()
  const startDate = dates[0] || base?.startDate || ''
  const endDate = dates[dates.length - 1] || startDate
  const span = dayCount(startDate, endDate)
  const kept = (base?.items || [])
    .filter((item) => !isSetupSkeleton(item))
    .map((item) => ({ ...item, dayIndex: Math.min(item.dayIndex, Math.max(0, span - 1)) }))
  const cover = (input.coverPhotoId || '').trim()
  return {
    id: base?.id || uid('trip'),
    title: input.title.trim() || input.outbound.to || '새로운 여행',
    destination: input.outbound.to,
    startDate,
    endDate,
    adults: Math.max(1, base?.adults || 2),
    children: Math.max(0, base?.children || 0),
    infants: Math.max(0, base?.infants || 0),
    privateInfo: base?.privateInfo,
    notes: input.notes ?? base?.notes,
    items: [groundItem(startDate, input.outbound, 'outbound', input.mode), groundItem(startDate, input.inbound, 'return', input.mode), ...kept],
    market: input.market || base?.market,
    savedByUser: true,
    publishedSampleId: base?.publishedSampleId,
    shareId: base?.shareId,
    coverPhotoId: cover || undefined,
    setupTransport: input.mode,
  }
}

function codesIn(text: string): string[] {
  return [...text.matchAll(/\b([A-Z]{3})\b/g)].map((match) => match[1])
}

function segmentFromItem(item: TripItem, trip: Trip): SegmentDraft | null {
  const codes = codesIn(item.place || '')
  const fromCode = item.flight?.fromCode || codes[0] || ''
  const toCode = codes[codes.length - 1] || ''
  if (!fromCode || !toCode) return null
  const departDate = item.flight?.departDate || dateOn(trip.startDate, item.dayIndex)
  const arriveDate = item.flight?.arriveDate || departDate
  return {
    flightNo: item.flight?.flightNo || '',
    fromCode,
    toCode,
    departDate,
    departTime: item.time || '09:00',
    arriveDate,
    arriveTime: item.flight?.arriveTime || '12:00',
    layovers: (item.flight?.layovers || []).map((stop) => ({ ...stop })),
  }
}

function collapseLayoverItems(items: TripItem[], trip: Trip): SegmentDraft[] {
  const drafts: SegmentDraft[] = []
  const sorted = [...items].sort((a, b) => {
    const aKey = `${a.flight?.departDate || dateOn(trip.startDate, a.dayIndex)}T${a.time || '00:00'}`
    const bKey = `${b.flight?.departDate || dateOn(trip.startDate, b.dayIndex)}T${b.time || '00:00'}`
    return aKey.localeCompare(bKey)
  })
  for (const item of sorted) {
    const segment = segmentFromItem(item, trip)
    if (!segment) continue
    const prev = drafts[drafts.length - 1]
    if (
      prev &&
      !prev.layovers.length &&
      !segment.layovers.length &&
      item.flight?.journeyKind === 'layover' &&
      prev.flightNo &&
      prev.flightNo === segment.flightNo &&
      prev.toCode === segment.fromCode
    ) {
      prev.layovers.push({
        code: segment.fromCode,
        arriveDate: prev.arriveDate,
        arriveTime: prev.arriveTime,
        departDate: segment.departDate,
        departTime: segment.departTime,
      })
      prev.toCode = segment.toCode
      prev.arriveDate = segment.arriveDate
      prev.arriveTime = segment.arriveTime
      continue
    }
    drafts.push(segment)
  }
  return drafts
}

export function flightDraftsFromTrip(trip: Trip): { outbound: SegmentDraft[]; inbound: SegmentDraft[] } {
  const outbound = trip.items.filter((item) => item.kind === 'flight' && item.flight?.journey === 'outbound')
  const inbound = trip.items.filter((item) => item.kind === 'flight' && item.flight?.journey === 'return')
  return {
    outbound: collapseLayoverItems(outbound, trip),
    inbound: collapseLayoverItems(inbound, trip),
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
  coverPhotoId?: string
}): Trip {
  const outbound = input.outboundKind === 'direct' ? input.outbound.slice(0, 1) : input.outbound
  const inbound = input.returnKind === 'direct' ? input.inbound.slice(0, 1) : input.inbound
  const built = applyFlightSetup(null, {
    market: input.market,
    title: input.title,
    coverPhotoId: input.coverPhotoId,
    outbound,
    inbound,
  })
  return {
    ...built,
    adults: Math.max(1, input.adults),
    children: Math.max(0, input.children),
    infants: Math.max(0, input.infants),
    privateInfo: input.privateInfo,
  }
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
