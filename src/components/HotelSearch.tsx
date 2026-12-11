import { useState } from 'react'
import type { FormEvent } from 'react'
import type { HotelOffer, Trip } from '../types'
import { hotelCities, searchHotels } from '../lib/connect/engine'
import { dayCount } from '../lib/dates'
import { resolveDayCity, stayWindowForStop } from '../lib/dayCity'
import { krw } from '../lib/costs'

export type HotelManualDraft = {
  city: string
  checkIn: string
  checkOut: string
}

type Props = {
  trip: Trip
  focusDate?: string
  focusDayIndex?: number
  onClose: () => void
  onManual: (draft: HotelManualDraft) => void
  onPick: (offer: HotelOffer, checkIn: string, checkOut: string) => void
}

const CITY_ALIASES: Record<string, string[]> = {
  北京: ['베이징', '북경', '北京', 'PEK', 'PKX'],
  上海: ['상하이', '상해', '上海', 'PVG', 'SHA'],
  광저우: ['광저우', '广州', 'CAN'],
  서울: ['서울', '김포', '인천', 'GMP', 'ICN'],
  부산: ['부산', '김해', 'PUS'],
  제주: ['제주', 'CJU'],
}

function matchHotelCity(raw: string): string | undefined {
  const t = raw.trim()
  if (!t) return undefined
  const cities = hotelCities()
  for (const [canonical, aliases] of Object.entries(CITY_ALIASES)) {
    if (aliases.some((a) => t.includes(a)) && cities.includes(canonical)) return canonical
  }
  return cities.find((c) => t.includes(c) || c.includes(t))
}

function guessCity(destination: string, market?: Trip['market']): string {
  const first = destination.split(/[·,]/)[0]?.trim() ?? ''
  const matched = matchHotelCity(first)
  if (matched) return matched
  if (first) return first
  return market === 'kr' ? '서울' : '上海'
}

export function HotelSearch({ trip, focusDate, focusDayIndex, onClose, onManual, onPick }: Props) {
  // 현재 일차의 체류 도시(항공 도착 기준)로 도시·체크인·체크아웃 기본값을 맞춘다
  const dayCity = resolveDayCity(trip, focusDayIndex ?? 0)
  const stay = dayCity.stop ? stayWindowForStop(trip, dayCity.stop) : null
  const initialCity = dayCity.stop
    ? matchHotelCity(dayCity.label) || dayCity.label
    : guessCity(trip.destination, trip.market)
  const initialCheckIn = stay ? stay.checkIn : focusDate || trip.startDate
  const rawCheckOut = stay ? stay.checkOut : trip.endDate
  const initialCheckOut = rawCheckOut >= initialCheckIn ? rawCheckOut : initialCheckIn

  const [city, setCity] = useState(initialCity)
  const [checkIn, setCheckIn] = useState(initialCheckIn)
  const [checkOut, setCheckOut] = useState(initialCheckOut)
  const [rows, setRows] = useState<HotelOffer[] | null>(null)
  const [busy, setBusy] = useState(false)
  const nights = Math.max(1, dayCount(checkIn, checkOut) - 1)
  const rooms = Math.max(1, Math.ceil(Math.max(1, trip.adults + trip.children) / 2))
  const cityOptions = hotelCities().includes(city) ? hotelCities() : [city, ...hotelCities()]

  function openManual() {
    onManual({ city, checkIn, checkOut })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      setRows(await searchHotels({ city, checkIn, nights }))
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
        aria-labelledby="hotel-search-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="hotel-search-title">호텔 검색</h2>
        <form className="search-form" onSubmit={submit}>
          <label>
            도시
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              {cityOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label>
            체크인
            <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required />
          </label>
          <label>
            체크아웃
            <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required />
          </label>
          <div className="muted" style={{ alignSelf: 'end', paddingBottom: 8 }}>
            {nights}박 · 객실 {rooms}
          </div>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? '시세 조회 중…' : '검색'}
          </button>
        </form>

        {rows ? (
          <div className="result-block">
            <div className="kicker">숙소</div>
            {rows.length === 0 ? (
              <div>
                <p className="muted">검색된 숙소가 없습니다. 선택한 도시·날짜로 직접 입력할 수 있습니다.</p>
                <button className="btn ghost" type="button" onClick={openManual}>
                  이 조건으로 직접 입력
                </button>
              </div>
            ) : (
              <div className="fare-list">
                {rows.map((hotel) => (
                  <article className="fare-card" key={hotel.id}>
                    <div>
                      <b>{hotel.name}</b>
                      <div className="muted">
                        {hotel.city} · {hotel.area} · {'★'.repeat(hotel.stars)} · {hotel.rating}
                      </div>
                      <div className="muted">{hotel.amenities.join(' · ')}</div>
                    </div>
                    <div className="fare-side">
                      <div className="cost-n">{krw(hotel.nightly)}</div>
                      <div className="muted">1박 · 객실 1</div>
                      <div className="muted">총 {krw(hotel.nightly * nights * rooms)}</div>
                      <button className="btn forest" type="button" onClick={() => onPick(hotel, checkIn, checkOut)}>
                        일정에 넣기
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : null}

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
