import { useEffect, useMemo, useState } from 'react'
import type { SampleRecord, Trip, TripItem } from '../types'
import { cloneSampleTrip, listSamples } from '../data/samples'
import { dateOn, dayCount, formatRange, formatShort } from '../lib/dates'
import { KIND_LABEL } from '../lib/costs'
import { itemEnd } from '../lib/scheduleTime'
import { rescaleConnectItems } from '../lib/pax'

type Props = {
  /** 현재 편집 중인 여행 (목록에서 제외) */
  currentTripId: string
  /** 가져온 항목이 들어갈 현재 일차 (예: 2일차) */
  targetDayLabel: string
  tripAdults: number
  tripChildren: number
  /** 내 여행 목록 */
  ownTrips: Trip[]
  onClose: () => void
  onImport: (items: TripItem[]) => void
}

type Tab = 'mine' | 'sample'

type Source = {
  key: string
  title: string
  subtitle: string
  trip: Trip
}

function sortByTime(items: TripItem[]): TripItem[] {
  return [...items].sort((a, b) => a.time.localeCompare(b.time))
}

/** 항목이 있는 첫 일차 (없으면 1일차) */
function firstDayWithItems(trip: Trip): number {
  if (!trip.items.length) return 0
  return Math.min(...trip.items.map((item) => item.dayIndex))
}

function itemsOfDay(trip: Trip, dayIndex: number): TripItem[] {
  return sortByTime(trip.items.filter((item) => item.dayIndex === dayIndex))
}

export function ImportDayModal({
  currentTripId,
  targetDayLabel,
  tripAdults,
  tripChildren,
  ownTrips,
  onClose,
  onImport,
}: Props) {
  const [tab, setTab] = useState<Tab>('mine')
  const [samples, setSamples] = useState<SampleRecord[] | null>(null)
  const [samplesError, setSamplesError] = useState(false)
  const [source, setSource] = useState<Source | null>(null)
  const [dayIndex, setDayIndex] = useState(0)
  const [picked, setPicked] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    let alive = true
    listSamples()
      .then((rows) => {
        if (alive) setSamples(rows)
      })
      .catch(() => {
        if (alive) setSamplesError(true)
      })
    return () => {
      alive = false
    }
  }, [])

  const mineSources = useMemo<Source[]>(
    () =>
      ownTrips
        .filter((row) => row.id !== currentTripId)
        .map((row) => ({
          key: `mine-${row.id}`,
          title: row.title || row.destination || '이름 없는 여행',
          subtitle: `${formatRange(row.startDate, row.endDate)} · 항목 ${row.items.length}개`,
          trip: row,
        })),
    [ownTrips, currentTripId],
  )

  // 샘플은 복사본으로 만들어 항목 id·사진을 현재 형식에 맞춘다
  const sampleSources = useMemo<Source[]>(
    () =>
      (samples ?? []).map((sample) => {
        const trip = cloneSampleTrip(sample)
        return {
          key: `sample-${sample.id}`,
          title: sample.title || sample.place,
          subtitle: `${formatRange(trip.startDate, trip.endDate)} · 항목 ${trip.items.length}개`,
          trip,
        }
      }),
    [samples],
  )

  const list = tab === 'mine' ? mineSources : sampleSources
  const days = source ? dayCount(source.trip.startDate, source.trip.endDate) : 0
  const dayItems = useMemo(
    () => (source ? itemsOfDay(source.trip, dayIndex) : []),
    [source, dayIndex],
  )
  const pickedCount = dayItems.filter((item) => picked.has(item.id)).length
  const allPicked = dayItems.length > 0 && pickedCount === dayItems.length

  function openSource(next: Source) {
    const first = firstDayWithItems(next.trip)
    setSource(next)
    setDayIndex(first)
    setPicked(new Set(itemsOfDay(next.trip, first).map((item) => item.id)))
  }

  function pickDay(index: number) {
    if (!source) return
    setDayIndex(index)
    setPicked(new Set(itemsOfDay(source.trip, index).map((item) => item.id)))
  }

  function toggleItem(id: string) {
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    setPicked(allPicked ? new Set() : new Set(dayItems.map((item) => item.id)))
  }

  function handleImport() {
    if (!source) return
    const chosen = dayItems.filter((item) => picked.has(item.id))
    if (!chosen.length) return
    // 항공·호텔 연동 금액은 원본 인원 기준이므로 현재 인원에 맞춘다
    onImport(
      rescaleConnectItems(
        chosen,
        source.trip.adults,
        source.trip.children,
        tripAdults,
        tripChildren,
      ),
    )
  }

  return (
    <div className="modal-back" role="presentation">
      <div
        className="modal import-day-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-day-title"
      >
        <h2 id="import-day-title">다른 일정에서 가져오기</h2>
        <p className="muted import-day-hint">
          선택한 항목은 현재 일정의 <strong>{targetDayLabel}</strong>에 추가됩니다. 기존 항목은 그대로 남습니다.
        </p>

        {!source ? (
          <>
            <div className="leg-tabs" role="group" aria-label="일정 종류">
              <button
                type="button"
                className={tab === 'mine' ? 'btn' : 'btn ghost'}
                aria-pressed={tab === 'mine'}
                onClick={() => setTab('mine')}
              >
                내 여행
              </button>
              <button
                type="button"
                className={tab === 'sample' ? 'btn' : 'btn ghost'}
                aria-pressed={tab === 'sample'}
                onClick={() => setTab('sample')}
              >
                추천 일정
              </button>
            </div>
            {tab === 'sample' && samplesError ? (
              <p className="muted">추천 일정을 불러오지 못했습니다.</p>
            ) : tab === 'sample' && samples === null ? (
              <p className="muted">추천 일정을 불러오는 중…</p>
            ) : list.length === 0 ? (
              <p className="muted">
                {tab === 'mine' ? '가져올 다른 여행이 없습니다.' : '추천 일정이 없습니다.'}
              </p>
            ) : (
              <div className="import-day-sources">
                {list.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    className="import-day-source"
                    onClick={() => openSource(row)}
                  >
                    <strong>{row.title}</strong>
                    <small>{row.subtitle}</small>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="import-day-head">
              <button
                className="btn ghost item-modal-back"
                type="button"
                onClick={() => setSource(null)}
              >
                ← 일정 목록
              </button>
              <strong>{source.title}</strong>
            </div>
            <div className="import-day-chips" role="group" aria-label="가져올 일차">
              {Array.from({ length: days }, (_, i) => {
                const count = source.trip.items.filter((item) => item.dayIndex === i).length
                return (
                  <button
                    key={i}
                    type="button"
                    className={`import-day-chip${i === dayIndex ? ' on' : ''}`}
                    aria-pressed={i === dayIndex}
                    onClick={() => pickDay(i)}
                  >
                    <span>{i + 1}일차</span>
                    <small>
                      {formatShort(dateOn(source.trip.startDate, i))} · {count}개
                    </small>
                  </button>
                )
              })}
            </div>
            {dayItems.length === 0 ? (
              <p className="muted">이 일차에는 가져올 항목이 없습니다.</p>
            ) : (
              <>
                <div className="import-day-toolbar">
                  <button className="btn ghost" type="button" onClick={toggleAll}>
                    {allPicked ? '전체 해제' : '전체 선택'}
                  </button>
                  <span className="muted">
                    {pickedCount} / {dayItems.length}개 선택
                  </span>
                </div>
                <ul className="import-day-list">
                  {dayItems.map((item) => (
                    <li key={item.id}>
                      <label className="import-day-item">
                        <input
                          type="checkbox"
                          checked={picked.has(item.id)}
                          onChange={() => toggleItem(item.id)}
                        />
                        <span className="import-day-time">
                          <b>{item.time}</b>
                          {itemEnd(item) && itemEnd(item) !== item.time ? <span>{itemEnd(item)}</span> : null}
                        </span>
                        <span className="import-day-body">
                          <span className={`badge ${item.kind}`}>{KIND_LABEL[item.kind]}</span>
                          <strong>{item.title}</strong>
                          {item.place ? <small>{item.place}</small> : null}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}

        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onClose}>
            취소
          </button>
          {source ? (
            <button
              className="btn"
              type="button"
              disabled={pickedCount === 0}
              onClick={handleImport}
            >
              {pickedCount}개 항목 추가
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
