import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Airport } from '../data/airports'
import { DEST_AIRPORTS, CHINA_LOCAL_AIRPORTS, DOMESTIC_AIRPORTS } from '../data/airports'
import type { FlightOffer, Trip } from '../types'
import {
  groupedChinaLocalAirports,
  groupedDestinations,
  groupedOrigins,
  searchFlights,
  type FlightLeg,
} from '../lib/connect/engine'
import { krw } from '../lib/costs'

export type FlightManualDraft = {
  from: string
  to: string
  fromLabel: string
  toLabel: string
  date: string
  leg: FlightLeg
}

type Props = {
  trip: Trip
  focusDate?: string
  focusDayIndex?: number
  onClose: () => void
  onManual: (draft: FlightManualDraft) => void
  onPick: (offer: FlightOffer) => void
}

const LEGS_CN: { id: FlightLeg; label: string }[] = [
  { id: 'outbound', label: '출국' },
  { id: 'transfer', label: '환승' },
  { id: 'return', label: '귀국' },
]

const LEGS_KR: { id: FlightLeg; label: string; domesticReturn?: boolean }[] = [
  { id: 'domestic', label: '가는 편' },
  { id: 'domestic', label: '오는 편', domesticReturn: true },
]

const COPY: Record<
  FlightLeg,
  { dateLabel: string; results: string; fromLabel: string; toLabel: string }
> = {
  outbound: {
    dateLabel: '가는 날',
    results: '출발 시간표',
    fromLabel: '출발',
    toLabel: '도착',
  },
  transfer: {
    dateLabel: '타는 날',
    results: '환승 시간표',
    fromLabel: '출발',
    toLabel: '도착',
  },
  return: {
    dateLabel: '오는 날',
    results: '도착 시간표',
    fromLabel: '출발',
    toLabel: '도착',
  },
  domestic: {
    dateLabel: '가는 날',
    results: '국내선 시간표',
    fromLabel: '출발',
    toLabel: '도착',
  },
}

function krAirportGroups(returnLeg: boolean, side: 'from' | 'to') {
  const mainland = DOMESTIC_AIRPORTS.filter((a) => a.code !== 'CJU')
  const jeju = DOMESTIC_AIRPORTS.filter((a) => a.code === 'CJU')
  const list =
    side === 'from'
      ? returnLeg
        ? jeju
        : mainland
      : returnLeg
        ? mainland
        : jeju
  return [['한국', list]] as ReturnType<typeof groupedOrigins>
}

function selectOptions(groups: ReturnType<typeof groupedOrigins>) {
  return groups.map(([country, list]) => (
    <optgroup key={country} label={country}>
      {list.map((a) => (
        <option key={a.code} value={a.code}>
          {a.city} {a.name} ({a.code})
        </option>
      ))}
    </optgroup>
  ))
}

function matchAirport(text: string, list: Airport[]) {
  const t = text.trim()
  if (!t) return undefined
  return list.find((a) => t.includes(a.city) || a.city.includes(t) || t.includes(a.name))
}

function otherChina(from: string) {
  if (from === 'PEK' || from === 'PKX') return 'PVG'
  return 'PEK'
}

function hasCode(list: Airport[], code: string) {
  return list.some((a) => a.code === code)
}

function airportLabelFromGroups(
  code: string,
  groupsList: ReturnType<typeof groupedOrigins>[],
): string {
  for (const groups of groupsList) {
    for (const [, list] of groups) {
      const hit = list.find((a) => a.code === code)
      if (hit) return `${hit.city} ${hit.name} (${hit.code})`
    }
  }
  return code
}

/** 이전 일정(현재 일차 이하)에 등록된 마지막 항공편의 도착 공항 코드를 찾는다 */
function lastArrivedChinaAirport(trip: Trip, focusDayIndex?: number): string | undefined {
  const flights = (trip.items || [])
    .filter((item) => item.kind === 'flight' && (focusDayIndex == null || item.dayIndex <= focusDayIndex))
    .sort((a, b) => a.dayIndex - b.dayIndex || a.time.localeCompare(b.time))

  for (let i = flights.length - 1; i >= 0; i -= 1) {
    const item = flights[i]
    const candidates = [
      item.flight?.destination || '',
      item.place?.includes('→') ? item.place.split('→').slice(1).join('→') : '',
      item.title?.includes('→') ? item.title.split('→').slice(1).join('→') : '',
      item.place || '',
      item.title || '',
    ]
    for (const text of candidates) {
      const codes = [...text.matchAll(/\b([A-Z]{3})\b/g)].map((m) => m[1])
      for (let c = codes.length - 1; c >= 0; c -= 1) {
        if (hasCode(CHINA_LOCAL_AIRPORTS, codes[c])) return codes[c]
      }
      const hit = matchAirport(text, CHINA_LOCAL_AIRPORTS)
      if (hit) return hit.code
    }
  }
  return undefined
}

function defaultsFor(
  leg: FlightLeg,
  trip: Trip,
  focusDate: string | undefined,
  focusDayIndex: number | undefined,
  prevFrom: string,
  prevTo: string,
) {
  const destHit = matchAirport(trip.destination, DEST_AIRPORTS)
  const localHit = matchAirport(trip.destination, CHINA_LOCAL_AIRPORTS)

  if (leg === 'outbound') {
    return {
      from: 'ICN',
      to: hasCode(DEST_AIRPORTS, prevTo)
        ? prevTo
        : hasCode(DEST_AIRPORTS, prevFrom)
          ? prevFrom
          : destHit?.code || 'PVG',
      date: trip.startDate,
    }
  }

  if (leg === 'transfer') {
    const arrived = lastArrivedChinaAirport(trip, focusDayIndex)
    const from =
      arrived ||
      (hasCode(CHINA_LOCAL_AIRPORTS, prevTo)
        ? prevTo
        : hasCode(CHINA_LOCAL_AIRPORTS, prevFrom)
          ? prevFrom
          : localHit?.code || 'PVG')
    const toCandidate =
      hasCode(CHINA_LOCAL_AIRPORTS, prevTo) && prevTo !== from ? prevTo : otherChina(from)
    const to = toCandidate === from ? otherChina(from) : toCandidate
    return { from, to, date: focusDate || trip.startDate }
  }

  const arrived = lastArrivedChinaAirport(trip, focusDayIndex)
  const from =
    arrived ||
    (hasCode(CHINA_LOCAL_AIRPORTS, prevFrom)
      ? prevFrom
      : hasCode(CHINA_LOCAL_AIRPORTS, prevTo)
        ? prevTo
        : localHit?.code || 'PVG')
  return { from, to: 'ICN', date: trip.endDate }
}

export function FlightSearch({ trip, focusDate, focusDayIndex, onClose, onManual, onPick }: Props) {
  const isKr = trip.market === 'kr'
  const [leg, setLeg] = useState<FlightLeg>(isKr ? 'domestic' : 'outbound')
  const [domesticReturn, setDomesticReturn] = useState(false)
  const [from, setFrom] = useState(isKr ? 'GMP' : 'ICN')
  const [to, setTo] = useState(
    isKr ? 'CJU' : matchAirport(trip.destination, DEST_AIRPORTS)?.code || 'PVG',
  )
  const [date, setDate] = useState(trip.startDate)
  const [out, setOut] = useState<FlightOffer[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const origins = groupedOrigins()
  const dests = groupedDestinations()
  const chinaLocal = groupedChinaLocalAirports()
  const copy = isKr
    ? {
        ...COPY.domestic,
        dateLabel: domesticReturn ? '오는 날' : '가는 날',
      }
    : COPY[leg]
  const fromGroups = isKr
    ? krAirportGroups(domesticReturn, 'from')
    : leg === 'outbound'
      ? origins
      : chinaLocal
  const toGroups = isKr
    ? krAirportGroups(domesticReturn, 'to')
    : leg === 'outbound'
      ? dests
      : leg === 'transfer'
        ? chinaLocal
        : origins

  function switchLeg(next: FlightLeg, returnLeg = false) {
    if (isKr) {
      setDomesticReturn(returnLeg)
      if (returnLeg) {
        setFrom('CJU')
        setTo('GMP')
        setDate(trip.endDate)
      } else {
        setFrom('GMP')
        setTo('CJU')
        setDate(trip.startDate)
      }
      setLeg('domestic')
      setOut(null)
      return
    }
    if (next === leg) return
    const nextVals = defaultsFor(next, trip, focusDate, focusDayIndex, from, to)
    setLeg(next)
    setFrom(nextVals.from)
    setTo(nextVals.to)
    setDate(nextVals.date)
    setOut(null)
  }

  function openManual() {
    onManual({
      from,
      to,
      fromLabel: airportLabelFromGroups(from, [fromGroups, origins, chinaLocal]),
      toLabel: airportLabelFromGroups(to, [toGroups, dests, chinaLocal, origins]),
      date,
      leg: isKr ? 'domestic' : leg,
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (from === to) return
    setBusy(true)
    try {
      const result = await searchFlights({ from, to, date, leg: isKr ? 'domestic' : leg })
      setOut(result.offers)
      setNotice(result.notice || '')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <div
        className="modal sheet-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="flight-search-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="flight-search-title">항공 검색</h2>
        <div className="leg-tabs" role="group" aria-label="항공 구간">
          {(isKr ? LEGS_KR : LEGS_CN).map((item, index) => {
            const returnLeg = 'domesticReturn' in item ? Boolean(item.domesticReturn) : false
            return (
              <button
                key={`${item.id}-${index}`}
                type="button"
                className={
                  isKr
                    ? domesticReturn === returnLeg
                      ? 'btn'
                      : 'btn ghost'
                    : leg === item.id
                      ? 'btn'
                      : 'btn ghost'
                }
                aria-pressed={isKr ? domesticReturn === returnLeg : leg === item.id}
                onClick={() => switchLeg(item.id, returnLeg)}
              >
                {item.label}
              </button>
            )
          })}
        </div>
        {isKr ? (
          <p className="muted flight-kr-tip">
            국내선은 김포·인천 ↔ 제주 시범 시간표입니다. 제주 외 권역은 KTX·렌터카·고속버스로 일정에 넣어 주세요.
          </p>
        ) : null}
        <form className="search-form flight-search-form" onSubmit={submit}>
          <label>
            {copy.fromLabel}
            <select value={from} onChange={(e) => setFrom(e.target.value)}>
              {selectOptions(fromGroups)}
            </select>
          </label>
          <label>
            {copy.toLabel}
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              {selectOptions(toGroups)}
            </select>
          </label>
          <label>
            {copy.dateLabel}
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <div className="search-actions">
            <button className="btn" type="submit" disabled={busy || from === to}>
              {busy ? '시간표 조회 중…' : '검색'}
            </button>
          </div>
        </form>

        {notice ? <p className="muted flight-notice">{notice}</p> : null}

        {out ? <ResultList title={copy.results} offers={out} onPick={onPick} onManual={openManual} /> : null}

        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={openManual}>
            직접 입력
          </button>
          <button className="btn ghost" type="button" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}

function ResultList({
  title,
  offers,
  onPick,
  onManual,
}: {
  title: string
  offers: FlightOffer[]
  onPick: (offer: FlightOffer) => void
  onManual: () => void
}) {
  if (offers.length === 0) {
    return (
      <div className="result-block">
        <p className="muted">검색된 항공편이 없습니다. 선택한 구간·날짜 그대로 직접 입력할 수 있습니다.</p>
        <button className="btn ghost" type="button" onClick={onManual}>
          이 조건으로 직접 입력
        </button>
      </div>
    )
  }
  return (
    <div className="result-block">
      <div className="kicker">{title}</div>
      <div className="fare-list">
          {offers.map((offer) => (
            <article className="fare-card" key={offer.id}>
              <div>
                <b>
                  {offer.airlineCode}
                  {offer.flightNo}
                </b>
                <span className="muted"> {offer.airline}</span>
                <div className="fare-route">
                  <strong>{offer.depart}</strong> {offer.from}
                  <span className="dash-mini" />
                  <strong>
                    {offer.arrive}
                    {offer.plusDay ? <sup>+{offer.plusDay}</sup> : null}
                  </strong>{' '}
                  {offer.to}
                </div>
                <div className="muted">
                  {offer.duration} · {offer.detail || `직항 · 잔여 ${offer.seats}석`}
                </div>
              </div>
              <div className="fare-side">
                <div className="cost-n">{krw(offer.price)}</div>
                <div className="muted">1인</div>
                <button className="btn" type="button" onClick={() => onPick(offer)}>
                  일정에 넣기
                </button>
              </div>
            </article>
          ))}
        </div>
    </div>
  )
}
