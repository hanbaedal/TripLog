import { useState } from 'react'
import { AIRPORTS, DOMESTIC_AIRPORTS } from '../data/airports'
import { addDays, todayIso } from '../lib/dates'
import {
  buildTripFromSetup,
  type JourneyKind,
  type SegmentDraft,
} from '../lib/itinerary'
import type { Market, Trip, TripPrivateInfo } from '../types'

type Props = {
  market: Market
  onClose: () => void
  onDone: (trip: Trip) => void
}

const EMPTY_PRIVATE: TripPrivateInfo = {
  passportName: '',
  passportNo: '',
  passportExpiry: '',
  birthDate: '',
  nationality: '',
  emergencyContact: '',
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
  }
}

function airportOptions() {
  const seen = new Set<string>()
  return [...AIRPORTS, ...DOMESTIC_AIRPORTS].filter((airport) => {
    if (seen.has(airport.code)) return false
    seen.add(airport.code)
    return true
  })
    .sort((a, b) => a.city.localeCompare(b.city, 'ko') || a.name.localeCompare(b.name, 'ko'))
    .map((airport) => (
      <option key={airport.code} value={airport.code}>
        {airport.city} {airport.name} ({airport.code})
      </option>
    ))
}

export function TripSetupWizard({ market, onClose, onDone }: Props) {
  const [step, setStep] = useState(0)
  const [title, setTitle] = useState('')
  const [outboundKind, setOutboundKind] = useState<JourneyKind>('direct')
  const [returnKind, setReturnKind] = useState<JourneyKind>('direct')
  const [outbound, setOutbound] = useState<SegmentDraft[]>([blankSegment(todayIso())])
  const [inbound, setInbound] = useState<SegmentDraft[]>([blankSegment(addDays(todayIso(), 3), 'PVG', 'ICN')])
  const [adults, setAdults] = useState(2)
  const [children, setChildren] = useState(0)
  const [infants, setInfants] = useState(0)
  const [privateInfo, setPrivateInfo] = useState<TripPrivateInfo>(EMPTY_PRIVATE)
  const [error, setError] = useState('')

  function patchSegment(
    list: SegmentDraft[],
    setList: (next: SegmentDraft[]) => void,
    index: number,
    patch: Partial<SegmentDraft>,
    kind: JourneyKind,
  ) {
    const next = list.map((row, i) => (i === index ? { ...row, ...patch } : row))
    if (patch.toCode && next[index + 1]) next[index + 1] = { ...next[index + 1], fromCode: patch.toCode }
    if (kind === 'layover' && patch.flightNo !== undefined) {
      setList(next.map((row) => ({ ...row, flightNo: patch.flightNo || '' })))
      return
    }
    setList(next)
  }

  function addSegment(list: SegmentDraft[], setList: (next: SegmentDraft[]) => void, kind: JourneyKind) {
    const prev = list[list.length - 1]
    setList([
      ...list,
      blankSegment(prev?.arriveDate || prev?.departDate || todayIso(), prev?.toCode || 'PVG', 'ICN'),
    ].map((row, index) => (kind === 'layover' && index > 0 ? { ...row, flightNo: list[0]?.flightNo || '' } : row)))
  }

  function validateJourney(list: SegmentDraft[], label: string): string {
    if (!list.length) return `${label} 항공을 입력해 주세요.`
    for (const row of list) {
      if (!row.flightNo.trim()) return `${label} 편명을 입력해 주세요.`
      if (!row.fromCode || !row.toCode || row.fromCode === row.toCode) return `${label} 출발·도착 공항을 확인해 주세요.`
      if (!row.departDate || !row.arriveDate) return `${label} 날짜를 입력해 주세요.`
      if (`${row.arriveDate}T${row.arriveTime}` < `${row.departDate}T${row.departTime}`) {
        return `${label} 도착이 출발보다 빠릅니다.`
      }
    }
    return ''
  }

  function finish() {
    const built = buildTripFromSetup({
      market,
      title,
      outboundKind,
      outbound,
      returnKind,
      inbound,
      adults,
      children,
      infants,
      privateInfo,
    })
    onDone(built)
  }

  const journey = step === 0 ? outbound : inbound
  const setJourney = step === 0 ? setOutbound : setInbound
  const kind = step === 0 ? outboundKind : returnKind
  const setKind = step === 0 ? setOutboundKind : setReturnKind

  return (
    <div className="modal-back" role="presentation">
      <div className="modal trip-setup" role="dialog" aria-modal="true" aria-labelledby="trip-setup-title">
        <h2 id="trip-setup-title">새 여행</h2>
        <p className="muted">출국·귀국 항공으로 여행 기간과 상세 일정을 만듭니다.</p>
        {step === 0 ? (
          <label className="gallery-write-title">
            여행 이름
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 청두 4박 5일" required />
          </label>
        ) : null}
        {step === 0 || step === 1 ? (
          <>
            <h3>{step === 0 ? '출국' : '귀국'}</h3>
            <div className="leg-tabs" role="group" aria-label="항공 유형">
              {(
                [
                  ['direct', '직항'],
                  ['layover', '경유 · 같은 편명'],
                  ['connection', '환승 · 다른 편명'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={kind === id ? 'btn' : 'btn ghost'}
                  onClick={() => setKind(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {(kind === 'direct' ? journey.slice(0, 1) : journey).map((row, index) => (
              <div className="trip-setup-leg" key={`${step}-${index}`}>
                <strong>{index + 1}구간</strong>
                <label>
                  편명
                  <input
                    value={row.flightNo}
                    onChange={(e) => patchSegment(journey, setJourney, index, { flightNo: e.target.value.toUpperCase() }, kind)}
                    placeholder="예: KE867"
                  />
                </label>
                <label>
                  출발
                  <select
                    value={row.fromCode}
                    onChange={(e) => patchSegment(journey, setJourney, index, { fromCode: e.target.value }, kind)}
                  >
                    {airportOptions()}
                  </select>
                </label>
                <label>
                  도착
                  <select
                    value={row.toCode}
                    onChange={(e) => patchSegment(journey, setJourney, index, { toCode: e.target.value }, kind)}
                  >
                    {airportOptions()}
                  </select>
                </label>
                <label>
                  출발 날짜
                  <input
                    type="date"
                    value={row.departDate}
                    onChange={(e) => patchSegment(journey, setJourney, index, { departDate: e.target.value }, kind)}
                  />
                </label>
                <label>
                  출발 시각
                  <input
                    type="time"
                    value={row.departTime}
                    onChange={(e) => patchSegment(journey, setJourney, index, { departTime: e.target.value }, kind)}
                  />
                </label>
                <label>
                  도착 날짜
                  <input
                    type="date"
                    value={row.arriveDate}
                    onChange={(e) => patchSegment(journey, setJourney, index, { arriveDate: e.target.value }, kind)}
                  />
                </label>
                <label>
                  도착 시각
                  <input
                    type="time"
                    value={row.arriveTime}
                    onChange={(e) => patchSegment(journey, setJourney, index, { arriveTime: e.target.value }, kind)}
                  />
                </label>
                {journey.length > 1 ? (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setJourney(journey.filter((_, i) => i !== index))}
                  >
                    구간 삭제
                  </button>
                ) : null}
              </div>
            ))}
            {kind !== 'direct' ? (
              <button type="button" className="btn ghost" onClick={() => addSegment(journey, setJourney, kind)}>
                구간 추가
              </button>
            ) : null}
          </>
        ) : null}
        {step === 2 ? (
          <div className="trip-setup-pax">
            <label>
              성인
              <input type="number" min={1} max={99} value={adults} onChange={(e) => setAdults(Number(e.target.value) || 1)} />
            </label>
            <label>
              소아
              <input type="number" min={0} max={99} value={children} onChange={(e) => setChildren(Number(e.target.value) || 0)} />
            </label>
            <label>
              유아
              <input type="number" min={0} max={99} value={infants} onChange={(e) => setInfants(Number(e.target.value) || 0)} />
            </label>
            <p className="muted">유아는 항공 좌석과 호텔 객실 수에 포함하지 않습니다. 작성자만 인원을 수정할 수 있습니다.</p>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="trip-setup-private">
            <p className="muted">여권 정보는 작성자에게만 보이고, 추천 일정과 공유 링크에는 포함되지 않습니다.</p>
            <label>
              여권 영문 이름
              <input value={privateInfo.passportName} onChange={(e) => setPrivateInfo({ ...privateInfo, passportName: e.target.value })} />
            </label>
            <label>
              여권 번호
              <input value={privateInfo.passportNo} onChange={(e) => setPrivateInfo({ ...privateInfo, passportNo: e.target.value })} />
            </label>
            <label>
              여권 만료일
              <input type="date" value={privateInfo.passportExpiry} onChange={(e) => setPrivateInfo({ ...privateInfo, passportExpiry: e.target.value })} />
            </label>
            <label>
              생년월일
              <input type="date" value={privateInfo.birthDate} onChange={(e) => setPrivateInfo({ ...privateInfo, birthDate: e.target.value })} />
            </label>
            <label>
              국적
              <input value={privateInfo.nationality} onChange={(e) => setPrivateInfo({ ...privateInfo, nationality: e.target.value })} placeholder="대한민국" />
            </label>
            <label>
              비상연락처
              <input value={privateInfo.emergencyContact} onChange={(e) => setPrivateInfo({ ...privateInfo, emergencyContact: e.target.value })} />
            </label>
          </div>
        ) : null}
        {error ? <p className="gallery-write-error">{error}</p> : null}
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onClose}>
            취소
          </button>
          {step > 0 ? (
            <button className="btn ghost" type="button" onClick={() => { setError(''); setStep(step - 1) }}>
              이전
            </button>
          ) : null}
          {step < 3 ? (
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (step === 0 && !title.trim()) {
                  setError('여행 이름을 입력해 주세요.')
                  return
                }
                if (step === 0 || step === 1) {
                  const rows = step === 0 ? outbound : inbound
                  const currentKind = step === 0 ? outboundKind : returnKind
                  const message = validateJourney(
                    currentKind === 'direct' ? rows.slice(0, 1) : rows,
                    step === 0 ? '출국' : '귀국',
                  )
                  if (message) {
                    setError(message)
                    return
                  }
                }
                setError('')
                setStep(step + 1)
              }}
            >
              다음
            </button>
          ) : (
            <button className="btn" type="button" onClick={finish}>
              일정 만들기
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
