import { useMemo, useState, type KeyboardEvent } from 'react'
import { AIRPORTS, DOMESTIC_AIRPORTS, airportByCode } from '../data/airports'
import { GALLERY_CITIES, citySlugFromPlace } from '../data/galleryTaxonomy.js'
import { KR_GALLERY_CITIES } from '../data/krGalleryCatalog.js'
import { addDays, todayIso } from '../lib/dates'
import {
  applyFlightSetup,
  applyGroundSetup,
  flightDraftsFromTrip,
  inferSetupTransport,
  groundLegsFromTrip,
  SETUP_TRANSPORT_LABEL,
  type GroundLeg,
  type JourneyRole,
  type LayoverStop,
  type SegmentDraft,
  type SetupTransport,
} from '../lib/itinerary'
import type { SiteNav } from '../lib/siteNav'
import type { FlightFare, Market, TravelerInfo, TravelerKind, Trip, TripPrivateInfo, User } from '../types'
import { CityChoice, type CityOption } from './CityChoice'
import { ImagePicker } from './ImagePicker'
import { PageShell } from './PageShell'

type Props = {
  market: Market
  user: User
  trip?: Trip | null
  /** 다른 여행에 저장해 둔 출국 인원. 각 칸에서 불러온다. */
  savedTravelers?: TravelerInfo[]
  nav: SiteNav
  onClose: () => void
  onDone: (trip: Trip) => void
  /** 참고사항만 바로 저장한다. 없으면 여행 정보 저장 때 함께 남긴다. */
  onNotesSave?: (notes: string) => void
}

type Panel = 'transport' | 'title' | 'cover' | 'outbound' | 'city' | 'inbound' | 'passport' | 'notes' | null

const SETUP_TRANSPORTS: SetupTransport[] = ['car', 'subway', 'bus', 'train', 'flight']
type RouteKind = 'round' | 'multi'

const EMPTY_PRIVATE: TripPrivateInfo = {
  passportName: '',
  passportNo: '',
  passportExpiry: '',
  birthDate: '',
  nationality: '',
  emergencyContact: '',
}

function blankTraveler(kind: TravelerKind): TravelerInfo {
  return { kind, passportName: '', passportNo: '', passportExpiry: '', birthDate: '', nationality: '' }
}

function travelersFromInfo(info: TripPrivateInfo | undefined, adults: number, children: number, infants: number): TravelerInfo[] {
  const saved = info?.travelers?.length
    ? info.travelers
    : info?.passportName || info?.passportNo
      ? [{ ...blankTraveler('adult'), passportName: info.passportName, passportNo: info.passportNo, passportExpiry: info.passportExpiry, birthDate: info.birthDate, nationality: info.nationality }]
      : []
  return (['adult', 'child', 'infant'] as const).flatMap((kind) => {
    const count = kind === 'adult' ? Math.max(1, adults) : kind === 'child' ? children : infants
    const mine = saved.filter((row) => row.kind === kind)
    return Array.from({ length: count }, (_, index) => mine[index] ? { ...mine[index], kind } : blankTraveler(kind))
  })
}

function partyCounts(rows: TravelerInfo[]): { adults: number; children: number; infants: number } {
  return {
    adults: Math.max(1, rows.filter((row) => row.kind === 'adult').length),
    children: rows.filter((row) => row.kind === 'child').length,
    infants: rows.filter((row) => row.kind === 'infant').length,
  }
}

function privateInfoWithParty(info: TripPrivateInfo): TripPrivateInfo {
  const travelers = info.travelers || []
  const first = travelers.find((row) => row.kind === 'adult') || travelers[0]
  return {
    ...info,
    passportName: first?.passportName || '',
    passportNo: first?.passportNo || '',
    passportExpiry: first?.passportExpiry || '',
    birthDate: first?.birthDate || '',
    nationality: first?.nationality || '',
    travelers,
  }
}

function hasPrivate(info?: TripPrivateInfo | null): boolean {
  if (!info) return false
  return Boolean(
    info.passportName ||
      info.passportNo ||
      info.emergencyContact ||
      info.travelers?.some((row) => row.passportName || row.passportNo || row.birthDate),
  )
}

function blankSegment(date: string, fromCode = 'ICN', toCode = 'PVG'): SegmentDraft {
  return {
    flightNo: '',
    fromCode,
    toCode,
    departDate: date,
    departTime: '09:00',
    arriveDate: date,
    arriveTime: '12:00',
    layovers: [],
  }
}

function blankLayover(row: SegmentDraft, market: Market): LayoverStop {
  const avoid = new Set([row.fromCode, row.toCode, ...row.layovers.map((stop) => stop.code)])
  const preferred = market === 'kr' ? ['CJU', 'GMP', 'ICN'] : ['XIY', 'PEK', 'PVG', 'CAN']
  const code = preferred.find((item) => !avoid.has(item)) || 'XIY'
  return {
    code,
    arriveDate: row.departDate,
    arriveTime: '12:00',
    departDate: row.arriveDate || row.departDate,
    departTime: '14:00',
  }
}

function airportChoices(market: Market): CityOption[] {
  const seen = new Set<string>()
  const list = market === 'kr' ? DOMESTIC_AIRPORTS : [...AIRPORTS, ...DOMESTIC_AIRPORTS]
  return list
    .filter((airport) => {
      if (seen.has(airport.code)) return false
      seen.add(airport.code)
      return true
    })
    .sort((a, b) => a.city.localeCompare(b.city, 'ko') || a.name.localeCompare(b.name, 'ko'))
    .map((airport) => ({ value: airport.code, label: `${airport.city} (${airport.code})` }))
}

function daysBetween(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00`).getTime()
  const end = new Date(`${to}T00:00:00`).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  return Math.round((end - start) / 86_400_000)
}

function outboundEndDate(segments: SegmentDraft[]): string {
  const last = segments[segments.length - 1]
  return last?.arriveDate || last?.departDate || ''
}

/** 도시 이동이 있으면 입국은 마지막으로 도착한 도시에서 출발한다. */
function withCityStay(outbound: SegmentDraft[], cities: SegmentDraft[]): SegmentDraft[] {
  const last = [...cities].reverse().find((row) => row.toCode && (row.arriveDate || row.departDate))
  if (!last || !outbound.length) return outbound
  const tail = outbound[outbound.length - 1]
  return [
    ...outbound.slice(0, -1),
    { ...tail, toCode: last.toCode, arriveDate: last.arriveDate || last.departDate || tail.arriveDate },
  ]
}

function shiftSegment(row: SegmentDraft, days: number): SegmentDraft {
  if (!days) return row
  return {
    ...row,
    departDate: row.departDate ? addDays(row.departDate, days) : row.departDate,
    arriveDate: row.arriveDate ? addDays(row.arriveDate, days) : row.arriveDate,
    layovers: row.layovers.map((stop) => ({
      ...stop,
      arriveDate: stop.arriveDate ? addDays(stop.arriveDate, days) : stop.arriveDate,
      departDate: stop.departDate ? addDays(stop.departDate, days) : stop.departDate,
    })),
  }
}

/** 첫 출국 날짜가 바뀌면 뒤 구간도 같은 날만큼 옮긴다. */
function followFirstOutboundDate(segments: SegmentDraft[], previous: string, nextDate: string): SegmentDraft[] {
  const delta = previous && nextDate ? daysBetween(previous, nextDate) : 0
  return segments.map((row, index) => {
    const moved = index === 0 ? row : shiftSegment(row, delta)
    if (moved.arriveDate && moved.departDate && moved.arriveDate < moved.departDate) {
      return { ...moved, arriveDate: moved.departDate }
    }
    if (index > 0 && nextDate && moved.departDate && moved.departDate < nextDate) {
      return shiftSegment(moved, daysBetween(moved.departDate, nextDate))
    }
    return moved
  })
}

function flightSetupLabel(list: SegmentDraft[]): string {
  const flightNo = list[0]?.flightNo.trim() || ''
  if (!flightNo) return '입력'
  if (list.some((row) => row.layovers.length)) return `${flightNo} · 경유`
  if (list.length > 1) return `${flightNo} · 환승`
  return flightNo
}

function inferRouteKind(outbound: SegmentDraft[], inbound: SegmentDraft[]): RouteKind {
  const home = outbound[0]?.fromCode
  const lastOut = outbound[outbound.length - 1]?.toCode
  const firstIn = inbound[0]?.fromCode
  const lastIn = inbound[inbound.length - 1]?.toCode
  if (home && lastOut && firstIn && lastIn) {
    if (firstIn === lastOut && lastIn === home) return 'round'
    return 'multi'
  }
  return 'round'
}

/** 왕복이면 입국은 출국이 마지막으로 도착한 도시에서 출발하고, 날짜는 출국일 뒤로 둔다. */
function alignInbound(
  outbound: SegmentDraft[],
  inbound: SegmentDraft[],
  routeKind: RouteKind,
  allowSameDay = false,
): SegmentDraft[] {
  const end = outboundEndDate(outbound)
  const home = outbound[0]?.fromCode
  const lastTo = outbound[outbound.length - 1]?.toCode
  const tentative = end ? addDays(end, 3) : inbound[0]?.departDate || todayIso()
  return inbound.map((row, index) => {
    let next = row
    if (routeKind === 'round' && index === 0 && lastTo) next = { ...next, fromCode: lastTo }
    if (routeKind === 'round' && index === inbound.length - 1 && home) next = { ...next, toCode: home }
    const tooEarly = !next.departDate || Boolean(end && (allowSameDay ? next.departDate < end : next.departDate <= end))
    if (tooEarly) {
      const date = index === 0 ? tentative : next.departDate && end && next.departDate > end ? next.departDate : tentative
      next = {
        ...next,
        departDate: date,
        arriveDate: !next.arriveDate || next.arriveDate <= end ? date : next.arriveDate,
        layovers: next.layovers.map((stop) => ({
          ...stop,
          arriveDate: !stop.arriveDate || (end && stop.arriveDate <= end) ? date : stop.arriveDate,
          departDate: !stop.departDate || (end && stop.departDate <= end) ? date : stop.departDate,
        })),
      }
    }
    return next
  })
}

function coverCityFor(market: Market, segments: SegmentDraft[]): string {
  const last = segments[segments.length - 1]
  const airport = airportByCode(last?.toCode || '')
  const slug = citySlugFromPlace(airport?.city || '')
  if (slug) return slug
  return market === 'kr' ? 'kr-seoul' : 'shanghai'
}

function splitClock(value: string): [string, string] {
  const [hour = '09', minute = '00'] = (value || '09:00').split(':')
  return [hour.padStart(2, '0').slice(0, 2), minute.padStart(2, '0').slice(0, 2)]
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (next: string) => void
}) {
  const [hour, minute] = splitClock(value)
  const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
  const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))
  return (
    <label className="flight-field">
      <span>{label}</span>
      <span className="flight-clock">
        <select aria-label={`${label} 시`} value={hour} onChange={(e) => onChange(`${e.target.value}:${minute}`)}>
          {hours.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <span>시</span>
        <select aria-label={`${label} 분`} value={minute} onChange={(e) => onChange(`${hour}:${e.target.value}`)}>
          {minutes.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <span>분</span>
      </span>
    </label>
  )
}

function FareFields({
  budget,
  purchase1,
  purchase2,
  purchase3,
  onChange,
}: {
  budget: string
  purchase1: string
  purchase2: string
  purchase3: string
  onChange: (key: 'budget' | 'purchase1' | 'purchase2' | 'purchase3', value: string) => void
}) {
  const fields = [
    ['budget', '초기 예산', budget],
    ['purchase1', '1차 구매', purchase1],
    ['purchase2', '2차 구매', purchase2],
    ['purchase3', '3차 구매', purchase3],
  ] as const
  return (
    <div className="flight-leg">
      <p className="muted flight-route-note">항공권 비용은 출국 항공에 일행 전체 금액으로 넣습니다. 상세 일정의 항공 예산과 집행에 합산됩니다.</p>
      {fields.map(([key, label, value]) => (
        <label className="flight-field" key={key}>
          <span>{label}</span>
          <input
            inputMode="numeric"
            value={value}
            placeholder="0"
            onChange={(event) => onChange(key, event.target.value.replace(/[^\d]/g, ''))}
          />
        </label>
      ))}
    </div>
  )
}

function FlightCard({
  role,
  row,
  index,
  market,
  minDate,
  onChange,
  onRemove,
}: {
  role: JourneyRole
  row: SegmentDraft
  index: number
  market: Market
  minDate?: string
  onChange: (next: SegmentDraft) => void
  onRemove?: () => void
}) {
  const heading = role === 'outbound' ? '출국환승일시' : role === 'city' ? '다음 도시' : '입국환승일시'
  return (
    <div className="flight-card">
      {index > 0 ? <p className="flight-subhead">{heading}</p> : null}
      <div className="flight-leg">
        <label className="flight-field">
          <span>항공편</span>
          <input
            value={row.flightNo}
            onChange={(e) => onChange({ ...row, flightNo: e.target.value.toUpperCase() })}
            placeholder="KE867"
          />
        </label>
        <label className="flight-field">
          <span>출발 도시</span>
          <CityChoice
            value={row.fromCode}
            options={airportChoices(market)}
            onChange={(fromCode) => onChange({ ...row, fromCode })}
            emptyLabel="선택"
          />
        </label>
        <label className="flight-field flight-date">
          <span>출발 날짜</span>
          <input type="date" min={minDate} value={row.departDate} onChange={(e) => onChange({ ...row, departDate: e.target.value })} />
        </label>
        <TimeField label="출발 시간" value={row.departTime} onChange={(departTime) => onChange({ ...row, departTime })} />
        <label className="flight-field">
          <span>도착 도시</span>
          <CityChoice
            value={row.toCode}
            options={airportChoices(market)}
            onChange={(toCode) => onChange({ ...row, toCode })}
            emptyLabel="선택"
          />
        </label>
        <label className="flight-field flight-date">
          <span>도착 날짜</span>
          <input type="date" min={row.departDate || minDate} value={row.arriveDate} onChange={(e) => onChange({ ...row, arriveDate: e.target.value })} />
        </label>
        <TimeField label="도착 시간" value={row.arriveTime} onChange={(arriveTime) => onChange({ ...row, arriveTime })} />
      </div>
      {row.layovers.map((stop, stopIndex) => (
        <div className="flight-leg flight-layover" key={`${row.fromCode}-${stopIndex}`}>
          <label className="flight-field">
            <span>경유 공항</span>
            <CityChoice
              value={stop.code}
              options={airportChoices(market)}
              onChange={(code) =>
                onChange({
                  ...row,
                  layovers: row.layovers.map((item, i) => (i === stopIndex ? { ...item, code } : item)),
                })
              }
              emptyLabel="선택"
            />
          </label>
          <label className="flight-field flight-date">
            <span>도착 날짜</span>
            <input
              type="date"
              min={minDate}
              value={stop.arriveDate}
              onChange={(e) =>
                onChange({
                  ...row,
                  layovers: row.layovers.map((item, i) => (i === stopIndex ? { ...item, arriveDate: e.target.value } : item)),
                })
              }
            />
          </label>
          <TimeField
            label="도착 시간"
            value={stop.arriveTime}
            onChange={(arriveTime) =>
              onChange({
                ...row,
                layovers: row.layovers.map((item, i) => (i === stopIndex ? { ...item, arriveTime } : item)),
              })
            }
          />
          <label className="flight-field flight-date">
            <span>재출발 날짜</span>
            <input
              type="date"
              min={stop.arriveDate || minDate}
              value={stop.departDate}
              onChange={(e) =>
                onChange({
                  ...row,
                  layovers: row.layovers.map((item, i) => (i === stopIndex ? { ...item, departDate: e.target.value } : item)),
                })
              }
            />
          </label>
          <TimeField
            label="재출발 시간"
            value={stop.departTime}
            onChange={(departTime) =>
              onChange({
                ...row,
                layovers: row.layovers.map((item, i) => (i === stopIndex ? { ...item, departTime } : item)),
              })
            }
          />
          <button
            className="btn ghost flight-remove"
            type="button"
            onClick={() => onChange({ ...row, layovers: row.layovers.filter((_, i) => i !== stopIndex) })}
          >
            경유 삭제
          </button>
        </div>
      ))}
      <div className="flight-card-actions">
        {market === 'kr' ? null : (
          <button className="btn ghost" type="button" onClick={() => onChange({ ...row, layovers: [...row.layovers, blankLayover(row, market)] })}>
            경유 추가
          </button>
        )}
        {onRemove ? (
          <button className="btn ghost" type="button" onClick={onRemove}>
            구간 삭제
          </button>
        ) : null}
      </div>
    </div>
  )
}

function GroundLegFields({
  leg,
  cities,
  minDate,
  onChange,
}: {
  leg: GroundLeg
  cities: CityOption[]
  minDate?: string
  onChange: (next: GroundLeg) => void
}) {
  return (
    <div className="ground-leg">
      <label className="flight-field">
        <span>출발 도시</span>
        <CityChoice value={leg.from} options={cities} onChange={(from) => onChange({ ...leg, from })} emptyLabel="선택" />
      </label>
      <label className="flight-field">
        <span>출발 날짜</span>
        <input
          type="date"
          min={minDate}
          value={leg.departDate}
          onChange={(e) => onChange({ ...leg, departDate: e.target.value })}
        />
      </label>
      <TimeField label="출발 시간" value={leg.departTime} onChange={(departTime) => onChange({ ...leg, departTime })} />
      <label className="flight-field">
        <span>도착 도시</span>
        <CityChoice value={leg.to} options={cities} onChange={(to) => onChange({ ...leg, to })} emptyLabel="선택" />
      </label>
      <label className="flight-field">
        <span>도착 날짜</span>
        <input
          type="date"
          min={leg.departDate || minDate}
          value={leg.arriveDate}
          onChange={(e) => onChange({ ...leg, arriveDate: e.target.value })}
        />
      </label>
      <TimeField label="도착 시간" value={leg.arriveTime} onChange={(arriveTime) => onChange({ ...leg, arriveTime })} />
    </div>
  )
}

export function TripSetupWizard({ market, user, trip, savedTravelers = [], nav, onClose, onDone, onNotesSave }: Props) {
  const initial = trip ? flightDraftsFromTrip(trip) : { outbound: [], inbound: [], city: [] }
  const groundInitial = trip ? groundLegsFromTrip(trip) : { outbound: null, inbound: null }
  const kr = market === 'kr'
  const homeCode = kr ? 'GMP' : 'ICN'
  const awayCode = kr ? 'CJU' : 'PVG'
  const [panel, setPanel] = useState<Panel>(null)
  const [title, setTitle] = useState(trip?.title && trip.title !== '새로운 여행' ? trip.title : '')
  const [draftTitle, setDraftTitle] = useState(title)
  const [coverPhotoId, setCoverPhotoId] = useState(trip?.coverPhotoId || '')
  const [coverCity, setCoverCity] = useState<string | null>(null)
  const [setupTransport, setSetupTransport] = useState<SetupTransport | ''>(() => {
    if (!kr) return 'flight'
    if (trip) return inferSetupTransport(trip)
    return ''
  })
  const [outbound, setOutbound] = useState<SegmentDraft[]>(
    initial.outbound.length ? initial.outbound : [blankSegment(todayIso(), homeCode, awayCode)],
  )
  const [cityMoves, setCityMoves] = useState<SegmentDraft[]>(initial.city || [])
  const [inbound, setInbound] = useState<SegmentDraft[]>(() => {
    const start = initial.outbound.length ? initial.outbound : [blankSegment(todayIso(), homeCode, awayCode)]
    const back = initial.inbound.length ? initial.inbound : [blankSegment(addDays(todayIso(), 3), awayCode, homeCode)]
    if (trip && initial.inbound.length) return back
    return alignInbound(start, back, kr ? 'round' : inferRouteKind(start, back), kr)
  })
  const [routeKind, setRouteKind] = useState<RouteKind>(() => {
    if (kr) return 'round'
    const start = initial.outbound.length ? initial.outbound : [blankSegment(todayIso())]
    const back = initial.inbound.length ? initial.inbound : [blankSegment(addDays(todayIso(), 3), 'PVG', 'ICN')]
    return inferRouteKind(start, back)
  })
  const groundStart = trip?.startDate || todayIso()
  const groundEnd = trip?.endDate && trip.endDate > groundStart ? trip.endDate : addDays(groundStart, 3)
  const [groundOut, setGroundOut] = useState<GroundLeg>(
    groundInitial.outbound || {
      from: '서울',
      to: trip?.destination || '제주',
      departDate: groundStart,
      departTime: '09:00',
      arriveDate: groundStart,
      arriveTime: '12:00',
    },
  )
  const [groundIn, setGroundIn] = useState<GroundLeg>(
    groundInitial.inbound || {
      from: trip?.destination || '제주',
      to: '서울',
      departDate: groundEnd,
      departTime: '14:00',
      arriveDate: groundEnd,
      arriveTime: '17:00',
    },
  )
  const [privateInfo, setPrivateInfo] = useState<TripPrivateInfo>(() => {
    const base = trip?.privateInfo || { ...EMPTY_PRIVATE }
    const stored = base.travelers || []
    const adults = stored.filter((row) => row.kind === 'adult').length || trip?.adults || 1
    const children = stored.some((row) => row.kind === 'child') ? stored.filter((row) => row.kind === 'child').length : trip?.children || 0
    const infants = stored.some((row) => row.kind === 'infant') ? stored.filter((row) => row.kind === 'infant').length : trip?.infants || 0
    return {
      ...base,
      travelers: travelersFromInfo(base, adults, children, infants),
    }
  })
  const [notes, setNotes] = useState(trip?.notes || '')
  const [fareBudget, setFareBudget] = useState(trip?.flightFare?.budget ? String(trip.flightFare.budget) : '')
  const [farePurchase1, setFarePurchase1] = useState(trip?.flightFare?.purchase1 ? String(trip.flightFare.purchase1) : '')
  const [farePurchase2, setFarePurchase2] = useState(trip?.flightFare?.purchase2 ? String(trip.flightFare.purchase2) : '')
  const [farePurchase3, setFarePurchase3] = useState(trip?.flightFare?.purchase3 ? String(trip.flightFare.purchase3) : '')
  const [error, setError] = useState('')
  const [passportDraft, setPassportDraft] = useState<TripPrivateInfo | null>(null)
  const [notesDraft, setNotesDraft] = useState<string | null>(null)

  function setPartyCount(kind: TravelerKind, count: number) {
    const nextCount = kind === 'adult' ? Math.max(1, Math.min(20, count)) : Math.max(0, Math.min(20, count))
    setPrivateInfo((info) => {
      const rows = info.travelers || []
      const counts = partyCounts(rows)
      if (kind === 'adult') counts.adults = nextCount
      if (kind === 'child') counts.children = nextCount
      if (kind === 'infant') counts.infants = nextCount
      return { ...info, travelers: travelersFromInfo({ ...info, travelers: rows }, counts.adults, counts.children, counts.infants) }
    })
  }

  function updateTraveler(index: number, patch: Partial<TravelerInfo>) {
    setPrivateInfo((info) => ({
      ...info,
      travelers: (info.travelers || []).map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    }))
  }
  const cities = useMemo(() => {
    const list = market === 'kr' ? KR_GALLERY_CITIES : GALLERY_CITIES
    return [...list].sort((a, b) => a.label.localeCompare(b.label, 'ko'))
  }, [market])
  const photoCity =
    coverCity ??
    (kr && setupTransport && setupTransport !== 'flight'
      ? citySlugFromPlace(groundOut.to) || 'kr-seoul'
      : coverCityFor(market, outbound))

  function validate(list: SegmentDraft[], label: string): string {
    if (!list.length) return `${label} 항공을 입력해 주세요.`
    for (const row of list) {
      if (!row.flightNo.trim()) return `${label} 항공편을 입력해 주세요.`
      if (!row.fromCode || !row.toCode || row.fromCode === row.toCode) return `${label} 출발·도착 도시를 확인해 주세요.`
      if (!row.departDate || !row.arriveDate) return `${label} 날짜를 입력해 주세요.`
      if (`${row.arriveDate}T${row.arriveTime}` < `${row.departDate}T${row.departTime}`) {
        return `${label} 도착이 출발보다 빠릅니다.`
      }
      for (const stop of row.layovers) {
        if (!stop.code || stop.code === row.fromCode || stop.code === row.toCode) {
          return `${label} 경유 공항을 확인해 주세요.`
        }
      }
    }
    return ''
  }

  function alignGround(nextOut: GroundLeg, nextIn: GroundLeg): GroundLeg {
    const end = nextOut.arriveDate || nextOut.departDate
    const tentative = end ? addDays(end, 3) : nextIn.departDate
    const tooEarly = !nextIn.departDate || Boolean(end && nextIn.departDate < end)
    return {
      ...nextIn,
      from: nextOut.to || nextIn.from,
      to: nextOut.from || nextIn.to,
      departDate: tooEarly ? tentative : nextIn.departDate,
      arriveDate:
        tooEarly || !nextIn.arriveDate || (end && nextIn.arriveDate < end)
          ? tooEarly
            ? tentative
            : nextIn.arriveDate
          : nextIn.arriveDate,
    }
  }

  function finish() {
    if (kr && !setupTransport) {
      setError('교통편을 선택해 주세요.')
      return
    }
    if (!title.trim()) {
      setError('여행 이름을 입력해 주세요.')
      return
    }
    if (kr && setupTransport && setupTransport !== 'flight') {
      const legs = [
        ['가는 편', groundOut],
        ['오는 편', groundIn],
      ] as const
      for (const [label, leg] of legs) {
        if (!leg.from.trim() || !leg.to.trim() || leg.from.trim() === leg.to.trim()) {
          setError(`${label} 출발·도착 도시를 확인해 주세요.`)
          return
        }
        if (!leg.departDate || !leg.arriveDate) {
          setError(`${label} 날짜를 입력해 주세요.`)
          return
        }
        if (`${leg.arriveDate}T${leg.arriveTime}` < `${leg.departDate}T${leg.departTime}`) {
          setError(`${label} 도착이 출발보다 빠릅니다.`)
          return
        }
      }
      if (`${groundIn.departDate}T${groundIn.departTime}` < `${groundOut.arriveDate}T${groundOut.arriveTime}`) {
        setError('오는 편 출발이 가는 편 도착보다 빠릅니다.')
        return
      }
      onDone(
        applyGroundSetup(trip || null, {
          market: 'kr',
          title,
          coverPhotoId,
          mode: setupTransport,
          outbound: groundOut,
          inbound: groundIn,
          notes,
        }),
      )
      return
    }
    const outLabel = kr ? '출발' : '출국'
    const inLabel = kr ? '귀가' : '입국'
    const outboundError = validate(kr ? outbound.slice(0, 1).map((row) => ({ ...row, layovers: [] })) : outbound, outLabel)
    if (outboundError) {
      setError(outboundError)
      return
    }
    const inboundError = validate(kr ? inbound.slice(0, 1).map((row) => ({ ...row, layovers: [] })) : inbound, inLabel)
    if (inboundError) {
      setError(inboundError)
      return
    }
    const cityRows = kr ? [] : cityMoves.filter((row) => row.flightNo.trim() || row.fromCode || row.toCode)
    if (cityRows.length) {
      const cityError = validate(cityRows, '도시 이동')
      if (cityError) {
        setError(cityError)
        return
      }
      const leftAt = outboundEndDate(outbound)
      if (leftAt && cityRows.some((row) => row.departDate < leftAt)) {
        setError('도시 이동 출발이 출국 도착보다 빠릅니다.')
        return
      }
    }
    if (kr && outbound[0] && inbound[0]) {
      const outEnd = `${outbound[0].arriveDate}T${outbound[0].arriveTime}`
      const backStart = `${inbound[0].departDate}T${inbound[0].departTime}`
      if (backStart < outEnd) {
        setError('귀가 출발이 출발 항공 도착보다 빠릅니다.')
        return
      }
    }
    const amount = (value: string) => (value ? Number(value) : undefined)
    const flightFare: FlightFare = {
      budget: amount(fareBudget),
      purchase1: amount(farePurchase1),
      purchase2: amount(farePurchase2),
      purchase3: amount(farePurchase3),
    }
    onDone(
      applyFlightSetup(trip || null, {
        market: trip?.market || market,
        title,
        coverPhotoId,
        outbound: kr ? outbound.slice(0, 1).map((row) => ({ ...row, layovers: [] })) : outbound,
        inbound: kr ? inbound.slice(0, 1).map((row) => ({ ...row, layovers: [] })) : inbound,
        city: kr ? [] : cityMoves.filter((row) => row.fromCode && row.toCode && row.departDate),
        privateInfo: kr ? trip?.privateInfo : privateInfoWithParty(privateInfo),
        notes,
        setupTransport: kr ? 'flight' : trip?.setupTransport,
        flightFare,
      }),
    )
  }

  function onNotesKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    const el = event.currentTarget
    const start = el.selectionStart ?? notes.length
    const end = el.selectionEnd ?? start
    const before = notes.slice(0, start)
    const after = notes.slice(end)
    const base = notes.trim() ? before : `1. ${before}`
    const lineNo = base.split('\n').length + 1
    const insert = `\n${lineNo}. `
    const next = base + insert + after
    setNotes(next)
    const caret = (notes.trim() ? start : `1. ${before}`.length) + insert.length
    window.requestAnimationFrame(() => {
      el.selectionStart = caret
      el.selectionEnd = caret
    })
  }

  function addSegment(list: SegmentDraft[], setList: (next: SegmentDraft[]) => void, role: 'outbound' | 'inbound') {
    const prev = list[list.length - 1]
    const fromCode = prev?.toCode || 'PVG'
    const home = outbound[0]?.fromCode || 'ICN'
    const toCode = role === 'inbound' && routeKind === 'round' ? home : fromCode === 'ICN' ? 'GMP' : 'ICN'
    const base = outbound[0]?.departDate || todayIso()
    const date = prev?.arriveDate || prev?.departDate || base
    setList([...list, blankSegment(date < base ? base : date, fromCode, toCode)])
  }

  function changeRoute(next: RouteKind) {
    setRouteKind(next)
    setInbound((current) => alignInbound(withCityStay(outbound, cityMoves), current, next, kr))
  }

  function changeOutbound(index: number, row: SegmentDraft) {
    const previousDate = outbound[0]?.departDate || ''
    let next = outbound.map((item, i) => (i === index ? row : item))
    if (index === 0 && row.departDate && row.departDate !== previousDate) {
      next = followFirstOutboundDate(next, previousDate, row.departDate)
    }
    setOutbound(next)
    setInbound((current) => alignInbound(withCityStay(next, cityMoves), current, routeKind, kr))
  }

  function addCityMove() {
    const prev = cityMoves[cityMoves.length - 1]
    const fromCode = prev?.toCode || outbound[outbound.length - 1]?.toCode || ''
    const date = prev?.arriveDate || prev?.departDate || outboundEndDate(outbound) || outbound[0]?.departDate || todayIso()
    setCityMoves([...cityMoves, blankSegment(date, fromCode, '')])
  }

  const groundReady = Boolean(groundOut.from && groundOut.to && groundIn.from && groundIn.to)
  const transportDone = !setupTransport
    ? '선택'
    : setupTransport === 'flight'
      ? outbound[0]?.flightNo.trim()
        ? `항공 · ${outbound[0].flightNo.trim()}`
        : '항공'
      : groundReady
        ? `${SETUP_TRANSPORT_LABEL[setupTransport]} · ${groundOut.from} → ${groundOut.to}`
        : SETUP_TRANSPORT_LABEL[setupTransport]
  const rows: { id: Panel; label: string; done: string }[] = kr
    ? [
        { id: 'title', label: '여행 이름', done: title.trim() || '입력' },
        { id: 'transport', label: '교통편', done: transportDone },
        { id: 'cover', label: '여행 대표 이미지', done: coverPhotoId ? '등록됨' : '입력' },
        { id: 'notes', label: '참고사항', done: notes.trim() ? '등록됨' : '입력' },
      ]
    : [
        { id: 'title', label: '여행 이름', done: title.trim() || '입력' },
        { id: 'cover', label: '여행 대표 이미지', done: coverPhotoId ? '등록됨' : '입력' },
        { id: 'outbound', label: '출국 항공', done: flightSetupLabel(outbound) },
        { id: 'city', label: '도시 이동', done: cityMoves.length ? flightSetupLabel(cityMoves) : '없음' },
        { id: 'inbound', label: '입국 항공', done: flightSetupLabel(inbound) },
        { id: 'passport', label: '출국 정보', done: hasPrivate(privateInfo) ? '등록됨' : '입력' },
        { id: 'notes', label: '참고사항', done: notes.trim() ? '등록됨' : '입력' },
      ]

  function flightModal(role: 'outbound' | 'inbound' | 'city') {
    const list = role === 'outbound' ? outbound : role === 'city' ? cityMoves : inbound
    const setList = role === 'outbound' ? setOutbound : role === 'city' ? setCityMoves : setInbound
    const label = role === 'city' ? '도시 이동' : kr ? (role === 'outbound' ? '출발' : '귀가') : role === 'outbound' ? '출국' : '입국'
    const shown = kr ? list.slice(0, 1) : list
    return (
      <div className="modal-back setup-layer" role="presentation">
        <div className="modal trip-setup" role="dialog" aria-modal="true">
          <h2>{label} 항공</h2>
          {kr ? (
            <p className="muted flight-route-note">국내 항공은 직항 왕복입니다. 귀가 출발 도시는 출발 항공의 도착 도시입니다.</p>
          ) : (
            <>
              {role === 'city' ? null : (
                <div className="flight-route" role="group" aria-label="여정">
                  <button className={routeKind === 'round' ? 'btn' : 'btn ghost'} type="button" onClick={() => changeRoute('round')}>
                    왕복
                  </button>
                  <button className={routeKind === 'multi' ? 'btn' : 'btn ghost'} type="button" onClick={() => changeRoute('multi')}>
                    다구간
                  </button>
                </div>
              )}
              <p className="muted flight-route-note">
                {role === 'outbound'
                  ? '한국에서 중국으로 가는 항공입니다. 직항은 구간 하나, 같은 편의 중간 공항은 경유입니다.'
                  : role === 'city'
                    ? '중국에서 중국으로 가는 항공입니다. 없으면 비워 둡니다.'
                    : '중국에서 한국으로 오는 항공입니다. 환승은 구간 추가로 넣습니다.'}
              </p>
            </>
          )}
          <div className="flight-board">
            {role === 'outbound' ? (
              <FareFields
                budget={fareBudget}
                purchase1={farePurchase1}
                purchase2={farePurchase2}
                purchase3={farePurchase3}
                onChange={(key, value) => {
                  if (key === 'budget') setFareBudget(value)
                  if (key === 'purchase1') setFarePurchase1(value)
                  if (key === 'purchase2') setFarePurchase2(value)
                  if (key === 'purchase3') setFarePurchase3(value)
                }}
              />
            ) : null}
            {shown.map((row, index) => (
              <FlightCard
                key={`${role}-${index}`}
                role={role === 'outbound' ? 'outbound' : 'return'}
                row={row}
                index={index}
                market={market}
                minDate={
                  role === 'outbound'
                    ? outbound[0]?.departDate
                    : role === 'city'
                      ? cityMoves[index - 1]?.arriveDate || outboundEndDate(outbound) || outbound[0]?.departDate
                      : addDays(outboundEndDate(withCityStay(outbound, cityMoves)) || outbound[0]?.departDate || todayIso(), 0)
                }
                onChange={(next) => {
                  if (role === 'outbound') changeOutbound(index, next)
                  else setList(list.map((item, i) => (i === index ? next : item)))
                }}
                onRemove={role === 'city' || index > 0 ? () => setList(list.filter((_, i) => i !== index)) : undefined}
              />
            ))}
            {kr ? null : (
              <button
                className="btn ghost"
                type="button"
                onClick={() => (role === 'city' ? addCityMove() : addSegment(list, setList, role))}
              >
                {role === 'city' ? '이동 추가' : '구간 추가'}
              </button>
            )}
          </div>
          <div className="modal-actions">
            <button className="btn" type="button" onClick={() => setPanel(null)}>
              닫기
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <PageShell {...nav}>
      <section className="wrap section setup-page">
        <div className="section-head">
          <h2>{trip ? '여행 정보' : '새 여행'}</h2>
        </div>
        <p className="muted">
          {kr
            ? '여행 이름과 교통편을 입력하면 가는 일시와 오는 일시로 상세 일정이 만들어집니다.'
            : '출국, 여행 중 도시 이동, 입국 일시로 상세 일정이 만들어집니다.'}
        </p>
        <ol className="setup-menu">
          {rows.map((row, index) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => {
                  setError('')
                  setDraftTitle(title)
                  if (row.id === 'transport' && setupTransport === 'flight') {
                    setInbound((current) => alignInbound(outbound, current, 'round', kr))
                  }
                  if (row.id === 'transport' && setupTransport && setupTransport !== 'flight') {
                    setGroundIn((current) => alignGround(groundOut, current))
                  }
                  if (row.id === 'passport') setPassportDraft(privateInfo)
                  if (row.id === 'notes') setNotesDraft(notes)
                  setPanel(row.id)
                }}
              >
                <span>{index + 1}. {row.label}</span>
                <small>{row.done}</small>
              </button>
            </li>
          ))}
        </ol>
        {error ? <p className="gallery-write-error">{error}</p> : null}
        <div className="nav-actions">
          <button className="btn ghost" type="button" onClick={onClose}>
            취소
          </button>
          <button className="btn" type="button" onClick={finish}>
            상세 일정으로
          </button>
        </div>
      </section>

      {panel === 'transport' ? (
        <div className="modal-back setup-layer" role="presentation">
          <div className="modal trip-setup" role="dialog" aria-modal="true">
            <h2>교통편</h2>
            <p className="muted">이동 방법을 고르면 가는 편과 오는 편의 일시를 등록합니다.</p>
            <div className="flight-route setup-transport" role="group" aria-label="교통편">
              {SETUP_TRANSPORTS.map((mode) => (
                <button
                  key={mode}
                  className={setupTransport === mode ? 'btn' : 'btn ghost'}
                  type="button"
                  onClick={() => {
                    setSetupTransport(mode)
                    if (mode === 'flight') setInbound((current) => alignInbound(outbound, current, 'round', kr))
                    else setGroundIn((current) => alignGround(groundOut, current))
                  }}
                >
                  {SETUP_TRANSPORT_LABEL[mode]}
                </button>
              ))}
            </div>
            {setupTransport === 'flight' ? (
              <div className="flight-board">
                <p className="muted flight-route-note">국내 항공은 직항 왕복입니다. 귀가 출발 도시는 출발 항공의 도착 도시입니다.</p>
                <h3>출발</h3>
                <FareFields
                  budget={fareBudget}
                  purchase1={farePurchase1}
                  purchase2={farePurchase2}
                  purchase3={farePurchase3}
                  onChange={(key, value) => {
                    if (key === 'budget') setFareBudget(value)
                    if (key === 'purchase1') setFarePurchase1(value)
                    if (key === 'purchase2') setFarePurchase2(value)
                    if (key === 'purchase3') setFarePurchase3(value)
                  }}
                />
                {outbound.slice(0, 1).map((row, index) => (
                  <FlightCard
                    key={`out-${index}`}
                    role="outbound"
                    row={row}
                    index={index}
                    market={market}
                    minDate={outbound[0]?.departDate}
                    onChange={(next) => changeOutbound(index, next)}
                  />
                ))}
                <h3>귀가</h3>
                {inbound.slice(0, 1).map((row, index) => (
                  <FlightCard
                    key={`in-${index}`}
                    role="return"
                    row={row}
                    index={index}
                    market={market}
                    minDate={outboundEndDate(outbound) || outbound[0]?.departDate || todayIso()}
                    onChange={(next) => setInbound(inbound.map((item, i) => (i === index ? next : item)))}
                  />
                ))}
              </div>
            ) : null}
            {setupTransport && setupTransport !== 'flight' ? (
              <div className="flight-board">
                <h3>가는 편</h3>
                <GroundLegFields
                  leg={groundOut}
                  cities={cities.map((row) => ({ value: row.label, label: row.label }))}
                  onChange={(next) => {
                    setGroundOut(next)
                    setGroundIn((current) => alignGround(next, current))
                  }}
                />
                <h3>오는 편</h3>
                <GroundLegFields
                  leg={groundIn}
                  minDate={groundOut.arriveDate || groundOut.departDate}
                  cities={cities.map((row) => ({ value: row.label, label: row.label }))}
                  onChange={setGroundIn}
                />
              </div>
            ) : null}
            <div className="modal-actions">
              <button className="btn" type="button" onClick={() => setPanel(null)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {panel === 'title' ? (
        <div className="modal-back setup-layer" role="presentation">
          <form
            className="modal"
            onSubmit={(event) => {
              event.preventDefault()
              setTitle(draftTitle)
              setPanel(null)
            }}
          >
            <h2>여행 이름</h2>
            <label className="gallery-write-title">
              이름
              <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="예: 심천.홍콩.마카오" />
            </label>
            <div className="modal-actions">
              <button className="btn ghost" type="button" onClick={() => setPanel(null)}>취소</button>
              <button className="btn" type="submit">저장</button>
            </div>
          </form>
        </div>
      ) : null}

      {panel === 'cover' ? (
        <div className="modal-back setup-layer" role="presentation">
          <div className="modal" role="dialog" aria-modal="true">
            <h2>여행 대표 이미지</h2>
            <p className="muted">피씨에서 올리거나 갤러리에서 고릅니다. 공유 카드에 이 사진이 보입니다.</p>
            <ImagePicker
              photoId={coverPhotoId}
              onChange={(photoId, _pending, city) => {
                setCoverPhotoId(photoId)
                if (city) setCoverCity(city)
              }}
              user={user}
              label="대표 사진"
              defaultTitle={title || '대표 사진'}
              allowUpload
              galleryFilterPick
              pickLabel="갤러리"
              tripMarket={market}
              uploadMeta={{ city: photoCity, category: 'flight' }}
            />
            <label className="gallery-write-title">
              사진 도시
              <CityChoice
                value={photoCity}
                options={cities.map((row) => ({ value: row.slug, label: row.label }))}
                onChange={setCoverCity}
              />
            </label>
            {coverPhotoId ? (
              <button className="btn ghost" type="button" onClick={() => setCoverPhotoId('')}>사진 삭제</button>
            ) : null}
            <div className="modal-actions">
              <button className="btn" type="button" onClick={() => setPanel(null)}>닫기</button>
            </div>
          </div>
        </div>
      ) : null}

      {panel === 'outbound' && !kr ? flightModal('outbound') : null}
      {panel === 'city' && !kr ? flightModal('city') : null}
      {panel === 'inbound' && !kr ? flightModal('inbound') : null}

      {panel === 'passport' ? (
        <div className="modal-back setup-layer" role="presentation">
          <form
            className="modal"
            onSubmit={(event) => {
              event.preventDefault()
              setPanel(null)
            }}
          >
            <h2>출국 정보</h2>
            <p className="muted">인원을 정한 뒤 각 사람의 여권 정보를 입력합니다. 작성자에게만 보이고, 다른 여행에 있던 사람은 불러올 수 있습니다.</p>
            <div className="party-leg">
              {([
                ['adult', '성인', partyCounts(privateInfo.travelers || []).adults],
                ['child', '소아', partyCounts(privateInfo.travelers || []).children],
                ['infant', '유아', partyCounts(privateInfo.travelers || []).infants],
              ] as const).map(([kind, label, count]) => (
                <div className="flight-field party-stepper" key={kind}>
                  <span>{label}</span>
                  <div className="stepper">
                    <button type="button" aria-label={`${label} 줄이기`} onClick={() => setPartyCount(kind, count - 1)}>
                      −
                    </button>
                    <strong>{count}</strong>
                    <button type="button" aria-label={`${label} 늘리기`} onClick={() => setPartyCount(kind, count + 1)}>
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <label className="gallery-write-title">비상연락처<input value={privateInfo.emergencyContact} onChange={(e) => setPrivateInfo({ ...privateInfo, emergencyContact: e.target.value })} /></label>
            {(privateInfo.travelers || []).map((person, index) => {
              const kindLabel = person.kind === 'child' ? '소아' : person.kind === 'infant' ? '유아' : '성인'
              const order = (privateInfo.travelers || []).slice(0, index + 1).filter((row) => row.kind === person.kind).length
              return (
                <fieldset className="flight-card" key={`${person.kind}-${index}`}>
                  <legend>{kindLabel} {order}</legend>
                  {savedTravelers.length ? (
                    <label className="gallery-write-title">
                      기존 정보
                      <select
                        value=""
                        onChange={(event) => {
                          const picked = savedTravelers[Number(event.target.value)]
                          if (!picked) return
                          setPrivateInfo((info) => ({
                            ...info,
                            travelers: (info.travelers || []).map((row, rowIndex) =>
                              rowIndex === index ? { ...picked, kind: row.kind } : row,
                            ),
                          }))
                        }}
                      >
                        <option value="">불러오기</option>
                        {savedTravelers.map((row, rowIndex) => (
                          <option key={`${row.passportNo}-${rowIndex}`} value={rowIndex}>
                            {row.passportName || '이름 없음'}{row.passportNo ? ` · ${row.passportNo}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <label className="gallery-write-title">여권 영문 이름<input value={person.passportName} onChange={(e) => updateTraveler(index, { passportName: e.target.value })} /></label>
                  <label className="gallery-write-title">여권 번호<input value={person.passportNo} onChange={(e) => updateTraveler(index, { passportNo: e.target.value })} /></label>
                  <label className="gallery-write-title">여권 만료일<input type="date" value={person.passportExpiry} onChange={(e) => updateTraveler(index, { passportExpiry: e.target.value })} /></label>
                  <label className="gallery-write-title">생년월일<input type="date" value={person.birthDate} onChange={(e) => updateTraveler(index, { birthDate: e.target.value })} /></label>
                  <label className="gallery-write-title">국적<input value={person.nationality} onChange={(e) => updateTraveler(index, { nationality: e.target.value })} placeholder="대한민국" /></label>
                </fieldset>
              )
            })}
            <div className="modal-actions">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  if (passportDraft) setPrivateInfo(passportDraft)
                  setPassportDraft(null)
                  setPanel(null)
                }}
              >
                취소
              </button>
              <button className="btn" type="submit">저장</button>
            </div>
          </form>
        </div>
      ) : null}

      {panel === 'notes' ? (
        <div className="modal-back setup-layer" role="presentation">
          <form
            className="modal"
            onSubmit={(event) => {
              event.preventDefault()
              const next = notes.trim() === '1.' ? '' : notes.trim()
              setNotes(next)
              onNotesSave?.(next)
              setNotesDraft(null)
              setPanel(null)
            }}
          >
            <h2>참고사항</h2>
            <p className="muted">{notes.trim() ? '저장된 참고사항을 고치거나 지울 수 있습니다.' : '참고사항을 입력합니다. 줄을 바꾸면 번호가 붙습니다.'}</p>
            <textarea
              className="setup-notes"
              rows={8}
              value={notes}
              placeholder="참고사항"
              onKeyDown={onNotesKeyDown}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="modal-actions">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  if (notesDraft != null) setNotes(notesDraft)
                  setNotesDraft(null)
                  setPanel(null)
                }}
              >
                취소
              </button>
              {notes.trim() ? (
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => {
                    setNotes('')
                    onNotesSave?.('')
                    setNotesDraft(null)
                    setPanel(null)
                  }}
                >
                  삭제
                </button>
              ) : null}
              <button className="btn" type="submit">저장</button>
            </div>
          </form>
        </div>
      ) : null}
    </PageShell>
  )
}
