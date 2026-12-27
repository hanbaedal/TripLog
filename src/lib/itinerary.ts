import { AIRPORTS, DOMESTIC_AIRPORTS, airportByCode, airportForMarket } from '../data/airports'
import type { FlightFare, MealSlot, TransportMode, Trip, TripItem, TripPrivateInfo } from '../types'
import { cityLabelOfAirport } from './dayCity'
import { addDays, dateOn, dayCount } from './dates'
import { uid } from './id'
import { defaultDuration, itemDuration } from './scheduleTime'

export type JourneyKind = 'direct' | 'layover' | 'connection'
export type JourneyRole = 'outbound' | 'return' | 'city'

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
  city: '이동',
}

const ROLE_LABEL_KR: Record<JourneyRole, string> = {
  outbound: '출발',
  return: '귀가',
  city: '이동',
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

/** 이 항공 시간에 걸리는 기내식. 조식·중식·석식 이름만 돌려준다. */
export function inflightMealLabels(trip: Trip, flight: TripItem): string[] {
  if (flight.kind !== 'flight') return []
  const date = flight.flight?.departDate || dateOn(trip.startDate, flight.dayIndex)
  const labels: string[] = []
  for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
    const meal = trip.items.find((row) => row.kind === 'meal' && row.mealSlot === slot && row.title === '기내식')
    if (!meal || !covers(flight, trip, date, meal.time || MEAL_CLOCK[slot])) continue
    labels.push(MEAL_NAME[slot])
  }
  return labels
}

/** 기내식은 착륙 시각을 넘기지 않는다. */
function inflightMinutes(flight: TripItem, clock: string): number {
  const arrive = flight.flight?.arriveTime || ''
  if (!/^\d{2}:\d{2}$/.test(arrive) || !/^\d{2}:\d{2}$/.test(clock) || arrive <= clock) return 20
  const [ah, am] = arrive.split(':').map(Number)
  const [ch, cm] = clock.split(':').map(Number)
  return Math.max(10, Math.min(30, ah * 60 + am - (ch * 60 + cm)))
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
        durationMinutes: inflightMinutes(flight, clock),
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

function segmentKey(row: SegmentDraft): string {
  const stops = row.layovers
    .map((stop) => [stop.code, stop.arriveDate, stop.arriveTime, stop.departDate, stop.departTime].join(','))
    .join('|')
  return [row.flightNo, row.fromCode, row.toCode, row.departDate, row.departTime, row.arriveDate, row.arriveTime, stops].join('~')
}

function sameSegments(left: SegmentDraft[], right: SegmentDraft[]): boolean {
  return left.length === right.length && left.every((row, index) => segmentKey(row) === segmentKey(right[index]))
}

export function applyFlightSetup(
  base: Trip | null,
  input: {
    market: Trip['market']
    title: string
    coverPhotoId?: string
    outbound: SegmentDraft[]
    inbound: SegmentDraft[]
    city?: SegmentDraft[]
    privateInfo?: Trip['privateInfo']
    notes?: string
    setupTransport?: Trip['setupTransport']
    flightFare?: FlightFare
  },
): Trip {
  const outbound = usableSegments(input.outbound)
  const inbound = usableSegments(input.inbound)
  const city = usableSegments(input.city || [])
  const cover = (input.coverPhotoId || '').trim()
  const flightFare = cleanFare(input.flightFare)
  const stored = base ? flightDraftsFromTrip(base) : null
  if (base && stored && sameSegments(stored.outbound, outbound) && sameSegments(stored.city, city) && sameSegments(stored.inbound, inbound)) {
    return {
      ...base,
      title: input.title.trim() || base.title,
      notes: input.notes ?? base.notes,
      privateInfo: input.privateInfo ?? base.privateInfo,
      ...paxFromPrivate(input.privateInfo, base),
      coverPhotoId: cover || undefined,
      market: input.market || base.market,
      savedByUser: true,
      setupTransport: input.setupTransport ?? base.setupTransport,
      flightFare,
      items: stampOutboundFare(base.items, flightFare),
    }
  }
  const outboundKind = journeyKindOf(outbound)
  const returnKind = journeyKindOf(inbound)
  const dates = [...outbound, ...city, ...inbound].flatMap((row) => [row.departDate, row.arriveDate].filter(Boolean))
  const flightStart = dates.slice().sort()[0] || ''
  const flightEnd = dates.slice().sort().slice(-1)[0] || flightStart
  const startDate = base?.startDate && flightStart && base.startDate <= flightStart ? base.startDate : flightStart || base?.startDate || ''
  const endDate = flightEnd || base?.endDate || startDate
  const lastOut = outbound[outbound.length - 1]
  const routeNames = [lastOut?.toCode, ...city.map((row) => row.toCode)]
    .map((code) => {
      const airport = code ? airportForMarket(code, input.market) : undefined
      if (!airport || airport.code === 'ICN' || airport.code === 'GMP') return ''
      return cityLabelOfAirport(airport)
    })
    .filter((name, index, list) => name && list.indexOf(name) === index)
  const lastCity = routeNames[routeNames.length - 1] || ''
  const routeLabel = routeNames.join(' · ')
  const destination = base?.destination || routeLabel || lastCity
  const flights = [
    ...outbound.map((row, index) =>
      segmentItem(startDate, row, 'outbound', outboundKind, index, outbound.length, input.market),
    ),
    ...city.map((row, index) =>
      segmentItem(startDate, row, 'city', journeyKindOf([row]), index, city.length, input.market),
    ),
    ...inbound.map((row, index) =>
      segmentItem(startDate, row, 'return', returnKind, index, inbound.length, input.market),
    ),
  ]
  const replaced = base ? new Set(setupFlightItemIds(base)) : new Set<string>()
  const kept = (base?.items || []).filter((item) => !isSetupSkeleton(item) && !replaced.has(item.id))
  const lastDay = kept.reduce((max, item) => Math.max(max, item.dayIndex), dayCount(startDate, endDate) - 1)
  return syncInflightMeals({
    id: base?.id || uid('trip'),
    title: input.title.trim() || destination || '새로운 여행',
    destination,
    startDate,
    endDate: dateOn(startDate, Math.max(0, lastDay)),
    ...paxFromPrivate(input.privateInfo, base),
    privateInfo: input.privateInfo ?? base?.privateInfo,
    notes: input.notes ?? base?.notes,
    items: stampOutboundFare([...flights, ...kept], flightFare),
    flightFare,
    market: input.market || base?.market,
    savedByUser: true,
    publishedSampleId: base?.publishedSampleId,
    shareId: base?.shareId,
    coverPhotoId: cover || undefined,
    setupTransport: input.setupTransport ?? base?.setupTransport,
  })
}

function paxFromPrivate(info: Trip['privateInfo'], base: Trip | null): Pick<Trip, 'adults' | 'children' | 'infants'> {
  const rows = info?.travelers || []
  if (!rows.length) {
    return {
      adults: Math.max(1, base?.adults || 2),
      children: Math.max(0, base?.children || 0),
      infants: Math.max(0, base?.infants || 0),
    }
  }
  return {
    adults: Math.max(1, rows.filter((row) => row.kind === 'adult').length),
    children: rows.filter((row) => row.kind === 'child').length,
    infants: rows.filter((row) => row.kind === 'infant').length,
  }
}

function cleanFare(raw: FlightFare | undefined): FlightFare | undefined {
  const fare = {
    budget: Math.max(0, Math.round(raw?.budget || 0)),
    purchase1: Math.max(0, Math.round(raw?.purchase1 || 0)),
    purchase2: Math.max(0, Math.round(raw?.purchase2 || 0)),
    purchase3: Math.max(0, Math.round(raw?.purchase3 || 0)),
  }
  return fare.budget || fare.purchase1 || fare.purchase2 || fare.purchase3 ? fare : undefined
}

function purchaseTotal(fare: FlightFare | undefined): number | undefined {
  if (!fare) return undefined
  const total = (fare.purchase1 || 0) + (fare.purchase2 || 0) + (fare.purchase3 || 0)
  return total > 0 ? total : undefined
}

function fareSubtitle(fare: FlightFare | undefined): string {
  if (!fare) return ''
  const parts = [
    fare.budget ? `초기 ${fare.budget.toLocaleString('ko-KR')}` : '',
    fare.purchase1 ? `1차 ${fare.purchase1.toLocaleString('ko-KR')}` : '',
    fare.purchase2 ? `2차 ${fare.purchase2.toLocaleString('ko-KR')}` : '',
    fare.purchase3 ? `3차 ${fare.purchase3.toLocaleString('ko-KR')}` : '',
  ].filter(Boolean)
  return parts.join(' · ')
}

/** 항공권 비용은 첫 출국 항공 한 건에만 둔다. 상세 일정 예산·집행이 이 값을 합산한다. */
function stampOutboundFare(items: TripItem[], fare: FlightFare | undefined): TripItem[] {
  let stamped = false
  return items.map((item) => {
    if (item.kind !== 'flight') return item
    const firstOutbound = !stamped && item.flight?.journey === 'outbound'
    if (firstOutbound) stamped = true
    const budgetCost = firstOutbound ? fare?.budget || undefined : undefined
    const actualCost = firstOutbound ? purchaseTotal(fare) : undefined
    const subtitle = firstOutbound ? fareSubtitle(fare) || undefined : item.subtitle
    if (item.budgetCost === budgetCost && item.actualCost === actualCost && item.subtitle === subtitle) return item
    return { ...item, budgetCost, actualCost, subtitle }
  })
}

function isSetupSkeleton(item: TripItem): boolean {
  if (item.kind === 'flight' && (item.flight?.journey === 'outbound' || item.flight?.journey === 'return' || item.flight?.journey === 'city')) return true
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

function groundPlaceSide(text: string, side: 'from' | 'to'): string {
  if (!text.includes('→')) return ''
  const parts = text.split('→')
  const raw = (side === 'from' ? parts[0] : parts[parts.length - 1]).trim()
  return raw.replace(/\s+\d{1,2}:\d{2}.*$/, '').replace(/^(자차|지하철|고속버스|기차)\s+/, '').trim()
}

function groundLegFromItem(item: TripItem, trip: Trip, role: JourneyRole): GroundLeg {
  const titleFrom = groundPlaceSide(item.title || '', 'from')
  const titleTo = groundPlaceSide(item.title || '', 'to')
  const placeFrom = groundPlaceSide(item.place || '', 'from')
  const placeTo = groundPlaceSide(item.place || '', 'to')
  const departDate = dateOn(trip.startDate, item.dayIndex)
  const arriveMatch = (item.place || '').match(/→\s*.+\s+(\d{2}:\d{2})\s*$/)
  return {
    from: placeFrom || titleFrom,
    to: placeTo || titleTo,
    departDate,
    departTime: item.time || '09:00',
    arriveDate: role === 'return' ? trip.endDate || departDate : departDate,
    arriveTime: arriveMatch?.[1] || (item.time && item.time > '12:00' ? item.time : '12:00'),
  }
}

function groundItemsForSetup(trip: Trip): { outbound: TripItem | null; inbound: TripItem | null } {
  const markedOut = trip.items.find((row) => row.kind === 'transport' && row.note === '출발') || null
  const markedIn = trip.items.find((row) => row.kind === 'transport' && row.note === '귀가') || null
  if (markedOut || markedIn) return { outbound: markedOut, inbound: markedIn }
  const moves = trip.items
    .filter((row) => row.kind === 'transport')
    .sort((a, b) => `${dateOn(trip.startDate, a.dayIndex)}T${a.time || '00:00'}`.localeCompare(`${dateOn(trip.startDate, b.dayIndex)}T${b.time || '00:00'}`))
  const outbound = moves[0] || null
  const inbound = moves.length > 1 ? moves[moves.length - 1] : null
  return { outbound, inbound }
}

export function groundLegsFromTrip(trip: Trip): {
  outbound: GroundLeg | null
  inbound: GroundLeg | null
  ids: string[]
} {
  const picked = groundItemsForSetup(trip)
  return {
    outbound: picked.outbound ? groundLegFromItem(picked.outbound, trip, 'outbound') : null,
    inbound: picked.inbound ? groundLegFromItem(picked.inbound, trip, 'return') : null,
    ids: [picked.outbound?.id, picked.inbound?.id].filter((id): id is string => Boolean(id)),
  }
}

export function inferSetupTransport(trip: Trip): SetupTransport | '' {
  if (trip.setupTransport) return trip.setupTransport
  if (flightDraftsFromTrip(trip).outbound.length) return 'flight'
  const item = groundItemsForSetup(trip).outbound
  if (!item) return ''
  const text = `${item.title || ''} ${item.place || ''} ${item.note || ''}`
  if (item.transportMode === 'rentalcar' || /자차|렌터/.test(text)) return 'car'
  if (item.transportMode === 'subway' || text.includes('지하철')) return 'subway'
  if (item.transportMode === 'bus' || /고속|버스/.test(text)) return 'bus'
  if (item.transportMode === 'train' || /기차|KTX|SRT/.test(text)) return 'train'
  return ''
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
  const replaced = base ? new Set(groundLegsFromTrip(base).ids) : new Set<string>()
  const kept = (base?.items || [])
    .filter((item) => !isSetupSkeleton(item) && !replaced.has(item.id))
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

const AIRPORT_LOOKUP = [...AIRPORTS, ...DOMESTIC_AIRPORTS]

function knownAirportCode(code: string, market?: Trip['market']): string {
  return airportForMarket(code, market)?.code || ''
}

function airportCodeFromText(text: string, market?: Trip['market']): string {
  if (!text) return ''
  for (const code of codesIn(text)) {
    const known = knownAirportCode(code, market)
    if (known) return known
  }
  const named = AIRPORT_LOOKUP.find((airport) => text.includes(airport.name))
  if (named) return named.code
  const city = AIRPORT_LOOKUP.find((airport) => text.includes(airport.city))
  return city?.code || ''
}

function sideText(text: string, side: 'from' | 'to'): string {
  if (!text.includes('→')) return side === 'to' ? text : ''
  const parts = text.split('→')
  return (side === 'from' ? parts[0] : parts[parts.length - 1]).trim()
}

function clockIn(text: string): string {
  const match = text.match(/\b(\d{1,2}:\d{2})\b/)
  if (!match) return ''
  const [hour, minute] = match[1].split(':')
  return `${hour.padStart(2, '0')}:${minute}`
}

function flightNoOf(item: TripItem): string {
  const saved = (item.flight?.flightNo || '').trim()
  if (saved) return saved
  const token = (item.title || '').trim().split(/\s+/)[0] || ''
  return /^[A-Za-z]{1,3}\d{1,4}[A-Za-z]?$/.test(token) ? token.toUpperCase() : ''
}

function isKoreaCode(code: string): boolean {
  return code === 'ICN' || code === 'GMP' || code === 'CJU'
}

function segmentFromItem(item: TripItem, trip: Trip): SegmentDraft | null {
  const market = trip.market
  const place = item.place || ''
  const title = item.title || ''
  const placeSides = place.split('→')
  const clockRoute =
    placeSides.length === 2 && /\d{1,2}:\d{2}/.test(placeSides[0]) && /^\s*\d{1,2}:\d{2}/.test(placeSides[1])
  const fromCode =
    knownAirportCode(item.flight?.fromCode || '', market) ||
    (clockRoute ? '' : airportCodeFromText(sideText(place, 'from'), market)) ||
    airportCodeFromText(sideText(title, 'from'), market)
  const toCode =
    (clockRoute ? '' : airportCodeFromText(sideText(place, 'to'), market)) ||
    airportCodeFromText(item.flight?.destination || '', market) ||
    airportCodeFromText(sideText(title, 'to'), market) ||
    (clockRoute ? airportCodeFromText(place, market) : '')
  const flightNo = flightNoOf(item)
  if (!flightNo && !fromCode && !toCode) return null
  const departDate = item.flight?.departDate || dateOn(trip.startDate, item.dayIndex)
  const departTime = item.time || clockIn(sideText(place, 'from')) || '09:00'
  const arriveTime = item.flight?.arriveTime || clockIn(sideText(place, 'to')) || '12:00'
  const arriveDate =
    item.flight?.arriveDate || (arriveTime < departTime ? addDays(departDate, 1) : departDate)
  return {
    flightNo,
    fromCode,
    toCode,
    departDate,
    departTime,
    arriveDate,
    arriveTime,
    layovers: (item.flight?.layovers || []).map((stop) => ({ ...stop })),
  }
}

function fillMissingFromCodes(drafts: SegmentDraft[]): SegmentDraft[] {
  return drafts.map((row, index) => {
    if (row.fromCode || index === 0) return row
    const prev = drafts[index - 1]
    return prev.toCode ? { ...row, fromCode: prev.toCode } : row
  })
}

function collapseLayoverItems(items: TripItem[], trip: Trip, previousTo = ''): SegmentDraft[] {
  const drafts: SegmentDraft[] = []
  const sorted = [...items].sort((a, b) => {
    const aKey = `${a.flight?.departDate || dateOn(trip.startDate, a.dayIndex)}T${a.time || '00:00'}`
    const bKey = `${b.flight?.departDate || dateOn(trip.startDate, b.dayIndex)}T${b.time || '00:00'}`
    return aKey.localeCompare(bKey)
  })
  const filled = fillMissingFromCodes(sorted.map((item) => segmentFromItem(item, trip)).filter((row): row is SegmentDraft => Boolean(row)))
  if (filled[0] && !filled[0].fromCode && previousTo) filled[0] = { ...filled[0], fromCode: previousTo }
  for (let index = 0; index < filled.length; index += 1) {
    const segment = filled[index]
    const item = sorted[index]
    const prev = drafts[drafts.length - 1]
    const sameFlight = Boolean(prev?.flightNo && prev.flightNo === segment.flightNo)
    const markedLayover = item?.flight?.journeyKind === 'layover'
    if (
      prev &&
      !prev.layovers.length &&
      !segment.layovers.length &&
      (markedLayover || sameFlight) &&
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

type SetupFlightPick = {
  outbound: SegmentDraft[]
  inbound: SegmentDraft[]
  city: SegmentDraft[]
  ids: string[]
}

function flightSortKey(item: TripItem, trip: Trip): string {
  return `${item.flight?.departDate || dateOn(trip.startDate, item.dayIndex)}T${item.time || '00:00'}`
}

function usableFlight(item: TripItem, trip: Trip): boolean {
  return item.kind === 'flight' && Boolean(segmentFromItem(item, trip))
}

/** 입국 환승: 중국 안에서 이어져 같은 날·다음 날 한국에 도착하는 구간. */
function connectsFlight(prev: SegmentDraft, next: SegmentDraft): boolean {
  const end = prev.arriveDate || prev.departDate
  if (!prev.toCode || prev.toCode !== next.fromCode || !end || !next.departDate) return false
  return next.departDate === end || next.departDate === addDays(end, 1)
}

function setupFlightPick(trip: Trip): SetupFlightPick {
  const flights = trip.items
    .filter((item) => usableFlight(item, trip))
    .sort((a, b) => flightSortKey(a, trip).localeCompare(flightSortKey(b, trip)))
  const tagged: { item: TripItem; row: SegmentDraft; role: 'outbound' | 'return' | 'city' }[] = []
  for (const item of flights) {
    const row = segmentFromItem(item, trip)
    if (!row) continue
    const fromKorea = isKoreaCode(row.fromCode)
    const toKorea = isKoreaCode(row.toCode)
    let role: 'outbound' | 'return' | 'city'
    if (fromKorea && !toKorea) role = 'outbound'
    else if (!fromKorea && toKorea) role = 'return'
    else if (!fromKorea && !toKorea && row.fromCode && row.toCode) role = 'city'
    else if (item.flight?.journey === 'return') role = 'return'
    else if (item.flight?.journey === 'city') role = 'city'
    else role = 'outbound'
    tagged.push({ item, row, role })
  }
  for (let index = tagged.length - 1; index >= 0; index -= 1) {
    if (tagged[index].role !== 'return') continue
    for (let prev = index - 1; prev >= 0; prev -= 1) {
      const earlier = tagged[prev]
      const later = tagged[prev + 1]
      if (earlier.role !== 'city' || !connectsFlight(earlier.row, later.row)) break
      earlier.role = 'return'
    }
  }
  const outboundItems = tagged.filter((row) => row.role === 'outbound').map((row) => row.item)
  const cityItems = tagged.filter((row) => row.role === 'city').map((row) => row.item)
  const inboundItems = tagged.filter((row) => row.role === 'return').map((row) => row.item)

  const outbound = collapseLayoverItems(outboundItems, trip)
  const city = collapseLayoverItems(cityItems, trip)
  return {
    outbound,
    city,
    inbound: collapseLayoverItems(inboundItems, trip),
    ids: [...outboundItems, ...cityItems, ...inboundItems].map((item) => item.id),
  }
}

export function setupFlightItemIds(trip: Trip): string[] {
  return setupFlightPick(trip).ids
}

export function flightDraftsFromTrip(trip: Trip): { outbound: SegmentDraft[]; inbound: SegmentDraft[]; city: SegmentDraft[] } {
  const picked = setupFlightPick(trip)
  return { outbound: picked.outbound, inbound: picked.inbound, city: picked.city }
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
    city: [],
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

/** 오전·오후·저녁으로 나누고, 기내식은 그 항공 시간 안에 들여 둔다. */
export function dayLines(trip: Trip, dayIndex: number): DayLine[] {
  const dayItems = trip.items.filter((item) => item.dayIndex === dayIndex)
  const slots = ['breakfast', 'lunch', 'dinner'] as const
  const entries: { time: string; line: DayLine }[] = []
  for (const item of dayItems) {
    if (item.kind === 'meal' && item.title === '기내식' && slots.some((slot) => slot === item.mealSlot)) continue
    entries.push({
      time: String(item.time || '00:00').padStart(5, '0'),
      line: { type: 'item', key: item.id, item, depth: 1 },
    })
  }
  const minutes = (time: string) => {
    const [h, m] = String(time || '00:00').split(':').map(Number)
    return (h || 0) * 60 + (m || 0)
  }
  for (const slot of slots) {
    if (!dayItems.some((item) => item.kind === 'meal' && item.mealSlot === slot)) {
      let start = minutes(MEAL_CLOCK[slot])
      const duration = defaultDuration('meal', slot)
      const busy = dayItems
        .filter((item) => item.time && !(item.kind === 'meal' && item.title === '기내식'))
        .map((item) => {
          const from = minutes(item.time)
          return { from, to: from + itemDuration(item) }
        })
        .sort((a, b) => a.from - b.from)
      for (const interval of busy) {
        if (interval.from < start + duration && interval.to > start) start = interval.to
      }
      const time = start < 24 * 60
        ? `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`
        : MEAL_CLOCK[slot]
      entries.push({ time, line: { type: 'placeholder', key: `ph-${slot}`, slot, time, label: MEAL_NAME[slot] } })
    }
  }
  entries.sort((a, b) => a.time.localeCompare(b.time))
  const between = (from: string, to: string) =>
    entries.filter((entry) => entry.time >= from && entry.time < to).map((entry) => entry.line)
  return [
    { type: 'heading', key: 'morning', title: '오전' },
    ...between('', '12:00'),
    { type: 'heading', key: 'afternoon', title: '오후' },
    ...between('12:00', MEAL_CLOCK.dinner),
    { type: 'heading', key: 'evening', title: '저녁' },
    ...between(MEAL_CLOCK.dinner, '99:99'),
  ]
}
