import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { registerBackHandler } from '../lib/appBack'
import type {
  ItemKind,
  MealSlot,
  ShoppingType,
  SightType,
  TransportMode,
  Trip,
  TripItem,
  User,
  GalleryPhoto,
} from '../types'
import { SIGHT_TYPES } from '../data/galleryTaxonomy.js'
import { PageShell } from './PageShell'
import { HotelSearch } from './HotelSearch'
import { ItemModal } from './ItemModal'
import { LegSuggest } from './LegSuggest'
import { ImportDayModal } from './ImportDayModal'
import { attachHotel } from '../lib/connect/attach'
import {
  BUDGET_KINDS,
  KIND_LABEL,
  MEAL_LABEL,
  SHOPPING_LABEL,
  SHOPPING_TYPES,
  TRANSPORT_LABEL,
  krw,
  summarize,
} from '../lib/costs'
import { itemActual, itemBudget } from '../lib/tripItem'
import { rescaleConnectItems } from '../lib/pax'
import { dateOn, dayCount, formatShort } from '../lib/dates'
import { resolveDayCity } from '../lib/dayCity'
import { dayLines, inflightMealLabels, syncInflightMeals } from '../lib/itinerary'
import { hasItemPhoto, resolveItemPhoto } from '../data/sightPhotos'
import { invalidateGalleryCache, loadGalleryPhotos, resolvePhotoSrc } from '../lib/galleryResolve'
import { uid } from '../lib/id'
import { addMinutes, type LegChoice, type MealChoice } from '../lib/placeLeg'
import { afterOverlappingFlights, defaultDuration, formatItemRange, formatItemSpan, itemEnd, nextStartOnDay, shiftOverlappingAfter } from '../lib/scheduleTime'
import { copyShareUrl, coverShareUrl, openWebShare, sampleShareUrl, shareToKakao, tripShareUrl } from '../lib/share'
import type { SiteNav } from '../lib/siteNav'
type Props = {
  trip: Trip
  user: User | null
  /** 내 여행 목록 (다른 일정에서 항목 가져오기용) */
  ownTrips?: Trip[]
  copyingSample?: boolean
  /** 추천 일정 미리보기일 때 공유 링크에 넣을 샘플 아이디 */
  previewSampleId?: string | null
  onPrepareTripShare?: () => Promise<string>
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error'
  onChange: (trip: Trip) => void
  /** 일정 항목 저장 직 여행 DB에 바로 반영할 때 */
  onPersistTrip?: (trip: Trip) => void | Promise<void>
  onSave?: () => void
  onSaveCopy?: () => void
  nav: SiteNav
  guideHint?: string
  onViewGuide?: () => void
  onPublish?: () => void
  onUnpublish?: () => void
  /** 항공 스케줄·대표 사진을 수정하는 창 */
  onEditFlights?: () => void
}

type ItemPreset = {
  kind: ItemKind
  time?: string
  mealSlot?: MealSlot
  sightType?: SightType | ''
  shoppingType?: ShoppingType
  transportMode?: TransportMode
  flightDraft?: {
    destination?: string
    note?: string
  }
  hotelDraft?: {
    place?: string
    note?: string
  }
}

const MAIN_CHIPS: {
  label: string
  action: 'hotel' | 'meal' | 'sight' | 'transport' | 'shopping' | 'reserve'
}[] = [
  { label: '+ 호텔', action: 'hotel' },
  { label: '+ 식비', action: 'meal' },
  { label: '+ 관광', action: 'sight' },
  { label: '+ 쇼핑', action: 'shopping' },
  { label: '+ 교통', action: 'transport' },
  { label: '+ 예비비', action: 'reserve' },
]

const MEAL_CHIPS: { label: string; mealSlot: MealSlot }[] = [
  { label: '조식', mealSlot: 'breakfast' },
  { label: '중식', mealSlot: 'lunch' },
  { label: '석식', mealSlot: 'dinner' },
  { label: '간식', mealSlot: 'snack' },
  { label: '음료', mealSlot: 'drink' },
  { label: '주류', mealSlot: 'alcohol' },
]

const TRANSPORT_CHIPS: { label: string; mode: TransportMode }[] = [
  { label: '기차', mode: 'train' },
  { label: '전철', mode: 'subway' },
  { label: '버스', mode: 'bus' },
  { label: '투어버스', mode: 'tourbus' },
  { label: '페리', mode: 'ferry' },
  { label: '택시', mode: 'taxi' },
  { label: '렌터카', mode: 'rentalcar' },
  { label: '도보', mode: 'walk' },
  { label: '기타', mode: 'other' },
]

const KIND_COLOR: Record<ItemKind, string> = {
  flight: 'var(--sky)',
  hotel: 'var(--forest)',
  meal: 'var(--meal)',
  sight: 'var(--gold)',
  shopping: 'var(--shop)',
  transport: 'var(--ink)',
  reserve: 'var(--reserve)',
}

function badgeText(item: TripItem): string {
  let label = KIND_LABEL[item.kind]
  if (item.kind === 'meal' && item.mealSlot) label = MEAL_LABEL[item.mealSlot]
  if (item.kind === 'sight' && item.sightType) {
    const row = SIGHT_TYPES.find((entry) => entry.slug === item.sightType)
    label = row ? `${KIND_LABEL.sight} · ${row.label}` : KIND_LABEL.sight
  }
  if (item.kind === 'shopping' && item.shoppingType) {
    label = `${KIND_LABEL.shopping} · ${SHOPPING_LABEL[item.shoppingType]}`
  }
  if (item.kind === 'transport' && item.transportMode) {
    label = `${KIND_LABEL.transport} · ${TRANSPORT_LABEL[item.transportMode]}`
  }
  return item.source === 'connect' ? `연동 · ${label}` : label
}

function costLine(item: TripItem): string {
  const budget = itemBudget(item)
  const actual = itemActual(item)
  if (actual != null) return `${budget ? krw(budget) : '—'} → ${krw(actual)}`
  return budget ? krw(budget) : '—'
}

function SightThumb({
  src,
  fallbackSrc,
  label,
  onOpen,
}: {
  src: string
  fallbackSrc: string
  label: string
  onOpen: (src: string) => void
}) {
  const initial = src || fallbackSrc
  const [display, setDisplay] = useState(initial)
  const [dead, setDead] = useState(false)
  useEffect(() => {
    setDisplay(src || fallbackSrc)
    setDead(false)
  }, [src, fallbackSrc])

  if (dead || !display) return null

  return (
    <button
      type="button"
      className="item-photo"
      aria-label={`${label} 사진 크게 보기`}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(display)
      }}
    >
      <img
        src={display}
        alt=""
        onError={() => {
          if (fallbackSrc && display !== fallbackSrc) {
            setDisplay(fallbackSrc)
            return
          }
          setDead(true)
        }}
      />
    </button>
  )
}

function tripDestinationFromTitle(title: string, fallback: string): string {
  const bit = String(title || '')
    .trim()
    .split(/\s+/)[0]
  return bit || fallback
}

export function Planner({
  trip,
  user,
  ownTrips = [],
  copyingSample,
  previewSampleId = null,
  onPrepareTripShare,
  saveStatus = 'idle',
  onChange,
  onPersistTrip,
  onSave,
  onSaveCopy,
  nav,
  guideHint = '',
  onViewGuide,
  onPublish,
  onUnpublish,
  onEditFlights,
}: Props) {
  const days = dayCount(trip.startDate, trip.endDate)
  const [day, setDay] = useState(0)
  const [editing, setEditing] = useState<TripItem | null>(null)
  const [preset, setPreset] = useState<ItemPreset | null>(null)
  const [chipMenu, setChipMenu] = useState<null | 'meal' | 'sight' | 'transport' | 'shopping'>(null)
  const [search, setSearch] = useState<null | 'hotel'>(null)
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [shareHint, setShareHint] = useState('')
  const [shareOpen, setShareOpen] = useState(false)
  const [activeShareUrl, setActiveShareUrl] = useState('')
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([])
  const open = editing !== null || preset !== null
  const locked = !user
  const publicShare = Boolean(copyingSample)
  const plannerHeadRef = useRef<HTMLDivElement>(null)
  const [plannerHeadHeight, setPlannerHeadHeight] = useState(0)

  useLayoutEffect(() => {
    const head = plannerHeadRef.current
    if (!head) return
    const update = () => setPlannerHeadHeight(head.getBoundingClientRect().height)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(head)
    return () => observer.disconnect()
  }, [])

  const overlayOpen =
    open || chipMenu !== null || search !== null || lightbox !== null || importOpen

  async function refreshGalleryPhotos() {
    invalidateGalleryCache()
    setGalleryPhotos(await loadGalleryPhotos())
  }

  useEffect(() => {
    void refreshGalleryPhotos()
  }, [])

  useEffect(() => {
    const needsPhoto = trip.items.some((item) => Boolean(item.photoId || item.photo))
    if (needsPhoto && galleryPhotos.length === 0) void refreshGalleryPhotos()
  }, [trip.items])

  useEffect(() => {
    if (!overlayOpen) return
    const url = `${window.location.pathname}${window.location.search}`
    window.history.pushState({ __triplogOverlay: 'planner' }, '', url)
  }, [overlayOpen])

  useEffect(() => {
    return registerBackHandler(() => {
      if (lightbox) {
        setLightbox(null)
        return true
      }
      if (search) {
        setSearch(null)
        return true
      }
      if (importOpen) {
        setImportOpen(false)
        return true
      }
      if (open) {
        return true
      }
      if (chipMenu) {
        setChipMenu(null)
        return true
      }
      return false
    })
  }, [chipMenu, importOpen, lightbox, open, search])

  const summary = useMemo(() => summarize(trip), [trip])
  const selected = Math.min(day, Math.max(0, days - 1))
  // 선택한 일차의 체류 도시: 정오까지 도착한 도시. 귀국편은 그날 도시를 바꾸지 않는다.
  const dayCity = useMemo(() => resolveDayCity(trip, selected), [trip, selected])
  const dayCityLabel = dayCity.label || trip.destination || ''

  const maxBarActual = Math.max(1, ...Object.values(summary.byKindActual))
  const maxMealActual = Math.max(1, ...Object.values(summary.byMealActual))
  const showExecBars = summary.actualItemCount > 0

  function patch(partial: Partial<Trip>) {
    if (locked) return
    const next = { ...trip, ...partial }
    if (next.endDate < next.startDate) next.endDate = next.startDate
    const n = dayCount(next.startDate, next.endDate)
    next.items = next.items.map((item) => ({
      ...item,
      dayIndex: Math.min(item.dayIndex, n - 1),
    }))
    onChange(next)
  }

  function setPax(nextAdults: number, nextChildren: number, nextInfants = trip.infants || 0) {
    if (locked) return
    const adults = Math.max(1, Math.min(99, nextAdults))
    const children = Math.max(0, Math.min(99, nextChildren))
    const infants = Math.max(0, Math.min(99, nextInfants))
    if (adults === trip.adults && children === trip.children && infants === (trip.infants || 0)) return
    const items = rescaleConnectItems(
      trip.items,
      trip.adults,
      trip.children,
      adults,
      children,
      trip.infants || 0,
      infants,
    )
    onChange({ ...trip, adults, children, infants, items })
  }

  function openItem(item: TripItem) {
    if (locked) return
    if (item.kind === 'flight') {
      onEditFlights?.()
      return
    }
    setPreset(null)
    setEditing(item)
  }

  const [followSight, setFollowSight] = useState<TripItem | null>(null)

  function saveItem(item: TripItem) {
    if (locked || item.kind === 'flight') return
    const exists = trip.items.some((it) => it.id === item.id)
    const draft = {
      ...trip,
      items: exists
        ? trip.items.map((it) => (it.id === item.id ? item : it))
        : shiftOverlappingAfter([...trip.items, item], item.id),
    }
    const next = item.kind === 'meal' ? syncInflightMeals(draft) : draft
    onChange(next)
    setEditing(null)
    setPreset(null)
    setFollowSight(!exists && item.kind === 'sight' ? item : null)
    if (item.photoId || item.photo) void refreshGalleryPhotos()
    if (onPersistTrip) void onPersistTrip(next)
  }

  function addFollow(item: TripItem) {
    const next = { ...trip, items: shiftOverlappingAfter([...trip.items, item], item.id) }
    onChange(next)
    if (onPersistTrip) void onPersistTrip(next)
  }

  function addLeg(choice: LegChoice) {
    if (!followSight) return
    const sight = trip.items.find((item) => item.id === followSight.id) || followSight
    const previous = trip.items
      .filter(
        (item) =>
          item.dayIndex === sight.dayIndex &&
          item.id !== sight.id &&
          item.time <= sight.time &&
          !(item.kind === 'meal' && item.title === '기내식'),
      )
      .sort((a, b) => a.time.localeCompare(b.time))
    const from = previous.at(-1)
    const minutesOf = (time: string) => {
      const [h, m] = time.split(':').map(Number)
      return h * 60 + m
    }
    const sightStart = minutesOf(sight.time)
    let previousEnd = 0
    for (const item of previous) {
      const end = minutesOf(itemEnd(item) || item.time)
      if (end >= minutesOf(item.time)) previousEnd = Math.max(previousEnd, end)
    }
    const desired = sightStart - choice.minutes
    const startMinutes = Math.max(0, desired, previousEnd)
    const start = addMinutes('00:00', startMinutes)
    const end = addMinutes(start, choice.minutes)
    const transport: TripItem = {
      id: uid('item'),
      dayIndex: followSight.dayIndex,
      time: start,
      durationMinutes: choice.minutes,
      kind: 'transport',
      title: `${from?.title || '출발'} → ${sight.title}`,
      place: sight.place,
      note: `${choice.minutes}분. ${choice.note}`,
      transportMode: choice.mode,
      budgetCost: choice.cost,
    }
    const sightTime = end > sight.time ? end : sight.time
    const updatedSight = { ...sight, time: sightTime }
    const items = [...trip.items.map((item) => (item.id === sight.id ? updatedSight : item)), transport]
    const next = {
      ...trip,
      items: sightTime !== sight.time ? shiftOverlappingAfter(items, sight.id) : items,
    }
    onChange(next)
    setFollowSight(updatedSight)
    if (onPersistTrip) void onPersistTrip(next)
  }

  function addMeal(choice: MealChoice) {
    if (!followSight) return
    const sight = trip.items.find((item) => item.id === followSight.id) || followSight
    const time = afterOverlappingFlights(trip.items, sight.dayIndex, itemEnd(sight), defaultDuration('meal', choice.slot))
    addFollow({
      id: uid('item'),
      dayIndex: followSight.dayIndex,
      time,
      durationMinutes: defaultDuration('meal', choice.slot),
      kind: 'meal',
      mealSlot: choice.slot,
      title: choice.title,
      place: followSight.place || trip.destination,
      note: choice.note,
      budgetCost: choice.cost,
    })
  }

  function deleteItem(id: string) {
    if (locked) return
    const removed = trip.items.find((it) => it.id === id)
    if (removed?.kind === 'flight') return
    const draft = { ...trip, items: trip.items.filter((it) => it.id !== id) }
    const next = draft
    onChange(next)
    setEditing(null)
    setPreset(null)
    if (onPersistTrip) void onPersistTrip(next)
  }

  /** 다른 일정에서 고른 항목을 현재 일차에 새 항목으로 추가한다 (기존 항목은 유지) */
  function importItems(items: TripItem[]) {
    if (locked || items.length === 0) return
    const added = items
      .filter((item) => item.kind !== 'flight')
      .map((item) => ({ ...item, id: uid('item'), dayIndex: selected }))
    if (added.length === 0) return
    const next = { ...trip, items: [...trip.items, ...added] }
    onChange(next)
    if (added.some((item) => item.photoId || item.photo)) void refreshGalleryPhotos()
    if (onPersistTrip) void onPersistTrip(next)
  }

  return (
    <PageShell {...nav} shellClass="planner-page">
    <div className={`planner-shell${locked ? ' is-locked' : ''}`}>
      <div className="planner-head-sticky" ref={plannerHeadRef}>
      <header className="planner-bar">
        <div className="planner-bar-inner">
          <div className="trip-compact">
            <div className="trip-identity">
              <label className="field trip-name">
                <span>여행 이름</span>
                <input
                  value={trip.title}
                  onChange={(e) => {
                    const title = e.target.value
                    patch({ title, destination: tripDestinationFromTitle(title, trip.destination) })
                  }}
                  placeholder="예: 심천.홍콩.마카오"
                  disabled={locked}
                />
              </label>
            </div>
            <div className="trip-dates">
              <label className="field field-date">
                <span>시작</span>
                <input
                  type="date"
                  value={trip.startDate}
                  onChange={(e) => patch({ startDate: e.target.value })}
                  disabled={locked}
                />
              </label>
              <span className="trip-date-sep" aria-hidden="true">
                –
              </span>
              <label className="field field-date">
                <span>종료</span>
                <input
                  type="date"
                  value={trip.endDate}
                  onChange={(e) => patch({ endDate: e.target.value })}
                  disabled={locked}
                />
              </label>
            </div>
            <div className="trip-pax">
              <label className="field field-pax">
                <span>성인</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={trip.adults}
                  onChange={(e) => setPax(Number(e.target.value) || 1, trip.children)}
                  disabled={locked}
                />
              </label>
              <label className="field field-pax">
                <span>소아</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={trip.children}
                  onChange={(e) => setPax(trip.adults, Number(e.target.value) || 0, trip.infants || 0)}
                  disabled={locked}
                />
              </label>
              <label className="field field-pax">
                <span>유아</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={trip.infants || 0}
                  onChange={(e) => setPax(trip.adults, trip.children, Number(e.target.value) || 0)}
                  disabled={locked}
                />
              </label>
            </div>
          </div>
          <div className="trip-cover-slot">
            {onEditFlights ? (
              <button className="trip-cover-thumb" type="button" onClick={onEditFlights} aria-label="대표 사진과 기초정보">
                {trip.coverPhotoId && resolvePhotoSrc(trip.coverPhotoId, galleryPhotos) ? (
                  <img src={resolvePhotoSrc(trip.coverPhotoId, galleryPhotos)} alt="" />
                ) : (
                  <span>대표</span>
                )}
              </button>
            ) : trip.coverPhotoId && resolvePhotoSrc(trip.coverPhotoId, galleryPhotos) ? (
              <span className="trip-cover-thumb">
                <img src={resolvePhotoSrc(trip.coverPhotoId, galleryPhotos)} alt="" />
              </span>
            ) : null}
          </div>
          <div className="planner-actions">
            {user && copyingSample && previewSampleId ? (
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setActiveShareUrl(sampleShareUrl(previewSampleId, trip.market === 'kr' ? 'kr' : 'cn'))
                  setShareOpen(true)
                }}
              >
                공유
              </button>
            ) : null}
            {onEditFlights ? (
              <button className="btn ghost" type="button" onClick={onEditFlights}>
                기초정보
              </button>
            ) : null}
            {user && !copyingSample && onPrepareTripShare ? (
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  void onPrepareTripShare()
                    .then((shareId) => {
                      if (!shareId) throw new Error('공유 링크를 만들지 못했습니다.')
                      setActiveShareUrl(tripShareUrl(shareId, trip.market === 'kr' ? 'kr' : 'cn'))
                      setShareOpen(true)
                    })
                    .catch((err) => {
                      setShareHint(err instanceof Error ? err.message : '공유 링크를 만들지 못했습니다.')
                      window.setTimeout(() => setShareHint(''), 3000)
                    })
                }}
              >
                공유
              </button>
            ) : null}
            {shareHint ? <span className="planner-save-hint">{shareHint}</span> : null}
            {user && copyingSample && onSaveCopy ? (
              <button className="btn stamp" type="button" onClick={onSaveCopy}>
                내 여행에 저장
              </button>
            ) : user && onSave ? (
              <button
                className="btn stamp"
                type="button"
                onClick={onSave}
                disabled={saveStatus === 'saving'}
              >
                {saveStatus === 'saving'
                  ? '저장 중…'
                  : saveStatus === 'saved'
                    ? '저장됨'
                    : '저장'}
              </button>
            ) : null}
            {saveStatus === 'error' ? (
              <span className="planner-save-hint">여행 이름·일정을 입력한 뒤 다시 저장해 주세요.</span>
            ) : null}
            {guideHint ? <span className="planner-save-hint">{guideHint}</span> : null}
            {user && !copyingSample && onPublish && onUnpublish ? (
              <button
                className="btn ghost"
                type="button"
                onClick={trip.publishedSampleId ? onUnpublish : onPublish}
              >
                {trip.publishedSampleId ? '공개 취소' : '추천 일정에 공개'}
              </button>
            ) : null}
            {user && onViewGuide ? (
              <button className="btn forest" type="button" onClick={onViewGuide}>
                안내서 보기
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <nav className="day-rail" aria-label="날짜">
        {Array.from({ length: days }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`day-btn ${i === selected ? 'active' : ''}`}
            onClick={() => setDay(i)}
          >
            {i + 1}일차
            <small>{formatShort(dateOn(trip.startDate, i))}</small>
          </button>
        ))}
      </nav>
      </div>

      <div className="planner-grid">
        <section className="timeline">
          {!locked ? (
            <div
              className="chips"
              style={{ top: `calc(var(--nav-h) + ${plannerHeadHeight}px)` }}
            >
              {chipMenu ? (
                <>
                  <button className="chip chip-back" type="button" onClick={() => setChipMenu(null)}>
                    ← 돌아가기
                  </button>
                  {chipMenu === 'meal'
                    ? MEAL_CHIPS.map((chip) => (
                        <button
                          key={chip.mealSlot}
                          className="chip"
                          type="button"
                          onClick={() => {
                            setEditing(null)
                            setPreset({ kind: 'meal', mealSlot: chip.mealSlot })
                            setChipMenu(null)
                          }}
                        >
                          {chip.label}
                        </button>
                      ))
                    : null}
                  {chipMenu === 'sight'
                    ? SIGHT_TYPES.map((row) => (
                        <button
                          key={row.slug}
                          className="chip"
                          type="button"
                          onClick={() => {
                            setEditing(null)
                            setPreset({ kind: 'sight', sightType: row.slug as SightType })
                            setChipMenu(null)
                          }}
                        >
                          {row.label}
                        </button>
                      ))
                    : null}
                  {chipMenu === 'transport'
                    ? TRANSPORT_CHIPS.map((chip) => (
                        <button
                          key={chip.mode}
                          className="chip"
                          type="button"
                          onClick={() => {
                            setEditing(null)
                            setPreset({ kind: 'transport', transportMode: chip.mode })
                            setChipMenu(null)
                          }}
                        >
                          {chip.label}
                        </button>
                      ))
                    : null}
                  {chipMenu === 'shopping'
                    ? SHOPPING_TYPES.map((row) => (
                        <button
                          key={row.slug}
                          className="chip"
                          type="button"
                          onClick={() => {
                            setEditing(null)
                            setPreset({ kind: 'shopping', shoppingType: row.slug })
                            setChipMenu(null)
                          }}
                        >
                          {row.label}
                        </button>
                      ))
                    : null}
                </>
              ) : (
                MAIN_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    className={`chip ${chip.action === 'hotel' ? 'connect' : ''}`}
                    type="button"
                    onClick={() => {
                      setEditing(null)
                      if (chip.action === 'hotel') {
                        setSearch('hotel')
                        return
                      }
                      if (chip.action === 'reserve') {
                        setPreset({ kind: 'reserve' })
                        return
                      }
                      setChipMenu(chip.action)
                    }}
                  >
                    {chip.label}
                  </button>
                ))
              )}
              {!chipMenu ? (
                <button className="chip" type="button" onClick={() => setImportOpen(true)}>
                  + 다른 일정 가져오기
                </button>
              ) : null}
            </div>
          ) : null}
          {dayLines(trip, selected).map((line) => {
            if (line.type === 'heading') {
              return (
                <h3 key={line.key} className="day-section-title">
                  {line.title}
                </h3>
              )
            }
            if (line.type === 'placeholder') {
              return (
                <button
                  key={line.key}
                  type="button"
                  className="day-placeholder"
                  disabled={locked}
                  onClick={() => {
                    setEditing(null)
                    setPreset({ kind: 'meal', mealSlot: line.slot, time: line.time })
                  }}
                >
                  {line.time} {line.label} 추가
                </button>
              )
            }
            const item = line.item
            return (() => {
              const destination =
                dayCityLabel || tripDestinationFromTitle(trip.title, '')
              const photo = hasItemPhoto(item.kind)
                ? resolveItemPhoto(item, destination, galleryPhotos)
                : undefined
              const pictured = Boolean(photo)
              const copy = (
                <>
                  <span className={`badge ${item.kind}`}>{badgeText(item)}</span>
                  <h3>{item.title}</h3>
                  {item.title === '기내식' ? null : formatItemSpan(item) ? <div className="meta item-span">{formatItemSpan(item)}</div> : null}
                  {inflightMealLabels(trip, item).length ? (
                    <div className="meta">기내식 · {inflightMealLabels(trip, item).join(' · ')}</div>
                  ) : null}
                  <div className="meta">
                    {[item.place, publicShare ? '' : item.subtitle, item.note].filter(Boolean).join(' · ')}
                  </div>
                  {pictured && !publicShare ? (
                    <div className="cost-n cost-line">{costLine(item)}</div>
                  ) : null}
                </>
              )
              const body = locked ? (
                <div className={pictured ? 'card-copy' : 'card-main'}>
                  {pictured ? (
                    copy
                  ) : (
                    <>
                      <div>{copy}</div>
                      {publicShare ? null : <div className="cost-n">{costLine(item)}</div>}
                    </>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className={pictured ? 'card-copy' : 'card-main'}
                  onClick={() => openItem(item)}
                >
                  {pictured ? (
                    copy
                  ) : (
                    <>
                      <div>{copy}</div>
                      {publicShare ? null : <div className="cost-n">{costLine(item)}</div>}
                    </>
                  )}
                </button>
              )
              return (
                <div key={line.key} className={`item-row day-depth-${line.depth}`}>
                  <div className="item-time">
                    <b>{item.time}</b>
                    {itemEnd(item) ? <span>{itemEnd(item)}</span> : null}
                  </div>
                  <div className="rail">
                    <div className={`dot ${item.kind}`} />
                  </div>
                  <article
                    className={`card${pictured ? ' card-photo' : ''}${
                      item.kind === 'flight' || item.kind === 'transport'
                        ? ' card-move'
                        : item.kind === 'meal'
                          ? ' card-meal'
                          : item.kind === 'shopping' || item.kind === 'sight'
                            ? ' card-stay'
                            : ''
                    }`}
                  >
                    {body}
                    {pictured ? (
                      <SightThumb
                        src={photo || ''}
                        fallbackSrc={photo || ''}
                        label={item.title}
                        onOpen={(src) => setLightbox({ src, title: item.title })}
                      />
                    ) : null}
                  </article>
                </div>
              )
            })()
          })}
        </section>

        <aside className="side-col">
          <section>
            <div className="kicker">{publicShare ? '예산' : '예산 · 집행'}</div>
            <div className="budget-summary-stack">
              <div className="budget-summary-line budget-summary-plan">
                <span className="budget-summary-label">예산 (계획)</span>
                <span className="budget-summary-amount">{krw(summary.total)}</span>
              </div>
              {!publicShare && summary.actualItemCount ? (
                <div className="budget-summary-line budget-summary-spent">
                  <span className="budget-summary-label">집행 (실제)</span>
                  <span className="budget-summary-amount">
                    {krw(summary.actualTotal)}
                    {summary.variance ? (
                      <span
                        className={`budget-summary-variance ${summary.variance > 0 ? 'variance-over' : 'variance-under'}`}
                      >
                        {summary.variance > 0 ? '+' : summary.variance < 0 ? '−' : ''}
                        {krw(Math.abs(summary.variance)).replace('원', '')}
                      </span>
                    ) : null}
                  </span>
                </div>
              ) : publicShare ? null : (
                <p className="muted budget-actual-hint">
                  집행 합계는 일정에 「실제 비용」을 넣으면 여기에 따로 표시됩니다.
                </p>
              )}
            </div>
            <p className="muted budget-meta">
              성인 {trip.adults}
              {trip.children ? ` · 소아 ${trip.children}` : ''}
              {trip.infants ? ` · 유아 ${trip.infants}` : ''}
              <br />
              1인 비용 {krw(summary.perPerson)} (성인 {summary.people}명 기준)
              {!publicShare && summary.actualItemCount ? (
                <>
                  <br />
                  1인당 집행 {krw(summary.actualPerPerson)}
                </>
              ) : null}
            </p>
            <p className="muted budget-meta">
              하루 평균 예산 {krw(summary.perDay)}
              {summary.nights > 0
                ? ` · ${summary.nights}박 ${summary.days}일`
                : ` · ${summary.days}일`}
            </p>
            {publicShare ? (
              <div className="budget-compare-head budget-compare-share">
                <span>항목</span>
                <span>예산</span>
              </div>
            ) : (
              <>
                <div className="kicker" style={{ marginTop: 10 }}>
                  예산 vs 집행
                </div>
                <div className="budget-compare-head">
                  <span>분류</span>
                  <span>예산</span>
                  <span>집행</span>
                  <span>차이</span>
                </div>
              </>
            )}
            {(publicShare ? summary.lines.filter((line) => line.depth === 0) : summary.lines).map((line) => {
              const delta = line.variance
              return (
                <div className={`budget-compare-row${line.depth ? ' budget-compare-sub' : ''}${publicShare ? ' budget-compare-share' : ''}`} key={line.id}>
                  <span>{line.label}</span>
                  <span>{line.budget ? krw(line.budget) : '—'}</span>
                  {publicShare ? null : (
                    <>
                      <span>{line.hasActual ? krw(line.actual) : '—'}</span>
                      <span className={delta > 0 ? 'variance-over' : delta < 0 ? 'variance-under' : ''}>
                        {line.hasActual ? (delta > 0 ? '+' : delta < 0 ? '−' : '') : ''}
                        {line.hasActual ? krw(Math.abs(delta)).replace('원', '') : '—'}
                      </span>
                    </>
                  )}
                </div>
              )
            })}
            <div className={`budget-compare-row budget-compare-total${publicShare ? ' budget-compare-share' : ''}`}>
              <span>집계</span>
              <span>{summary.total ? krw(summary.total) : '—'}</span>
              {publicShare ? null : <span>{summary.actualItemCount ? krw(summary.actualTotal) : '—'}</span>}
              {publicShare ? null : (
                <span
                  className={
                    summary.actualItemCount
                      ? summary.variance > 0
                        ? 'variance-over'
                        : summary.variance < 0
                          ? 'variance-under'
                          : ''
                      : ''
                  }
                >
                  {summary.actualItemCount
                    ? `${summary.variance > 0 ? '+' : summary.variance < 0 ? '−' : ''}${krw(Math.abs(summary.variance)).replace('원', '')}`
                    : '—'}
                </span>
              )}
            </div>
            {!publicShare && showExecBars ? (
              <>
                <p className="muted budget-bar-legend">분류별 집행</p>
                {BUDGET_KINDS.map((kind) => {
                  const actual = summary.byKindActual[kind]
                  return (
                    <div className="bar" key={kind}>
                      <span>{KIND_LABEL[kind]}</span>
                      <div className="bar-track">
                        {actual ? (
                          <div
                            className="bar-fill bar-fill-actual"
                            style={{
                              width: `${(actual / maxBarActual) * 100}%`,
                              background: KIND_COLOR[kind],
                            }}
                          />
                        ) : null}
                      </div>
                      <span>{actual ? krw(actual) : '0원'}</span>
                    </div>
                  )
                })}
                {summary.byKindActual.meal > 0 ? (
                  <>
                    <div style={{ height: 10 }} />
                    <div className="kicker">Meals · 집행</div>
                    {(['breakfast', 'lunch', 'dinner', 'latenight', 'snack'] as const).map((slot) => {
                      const actual = summary.byMealActual[slot]
                      return (
                        <div className="bar" key={slot}>
                          <span>{MEAL_LABEL[slot]}</span>
                          <div className="bar-track">
                            {actual ? (
                              <div
                                className="bar-fill bar-fill-actual"
                                style={{
                                  width: `${(actual / maxMealActual) * 100}%`,
                                  background: 'var(--meal)',
                                }}
                              />
                            ) : null}
                          </div>
                          <span>{actual ? krw(actual) : '0원'}</span>
                        </div>
                      )
                    })}
                  </>
                ) : null}
              </>
            ) : null}
          </section>
          <section>
            <div className="kicker">Today’s path</div>
            <h3 style={{ fontFamily: 'var(--serif)', margin: '6px 0 12px' }}>이날 동선</h3>
            <div className="route-list">
              {dayLines(trip, selected).map((line) => {
                if (line.type === 'heading') {
                  return (
                    <div className="kicker" key={line.key}>
                      {line.title}
                    </div>
                  )
                }
                if (line.type === 'placeholder') return null
                const item = line.item
                return (
                  <div className={`route-item day-depth-${line.depth}`} key={line.key}>
                    <i style={{ background: KIND_COLOR[item.kind] }} />
                    <div>
                      <b>{item.title}</b>
                      <div className="muted">
                        {formatItemRange(item)}
                        {item.place ? ` · ${item.place}` : ''}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
          {onViewGuide ? (
            <section>
              <button className="btn" type="button" onClick={onViewGuide} style={{ width: '100%' }}>
                안내서 보기
              </button>
            </section>
          ) : null}
        </aside>
      </div>

      {followSight && !locked ? (
        <LegSuggest
          trip={trip}
          sight={followSight}
          onPickLeg={addLeg}
          onPickMeal={addMeal}
          onClose={() => setFollowSight(null)}
        />
      ) : null}
      {open && !locked ? (
        <ItemModal
          dayIndex={selected}
          initial={editing ?? undefined}
          preset={editing ? undefined : preset ?? undefined}
          user={user}
          tripDestination={dayCityLabel}
          tripMarket={trip.market}
          tripAdults={trip.adults}
          tripChildren={trip.children}
          nextStart={editing ? undefined : preset?.time || nextStartOnDay(trip.items, selected) || undefined}
          onClose={() => {
            setEditing(null)
            setPreset(null)
            setChipMenu(null)
          }}
          onSave={saveItem}
          onDelete={editing ? () => deleteItem(editing.id) : undefined}
        />
      ) : null}
      {search === 'hotel' && !locked ? (
        <HotelSearch
          trip={trip}
          focusDate={dateOn(trip.startDate, selected)}
          focusDayIndex={selected}
          onClose={() => setSearch(null)}
          onManual={(draft) => {
            if (draft.checkIn && draft.checkIn >= trip.startDate && draft.checkIn <= trip.endDate) {
              const idx = dayCount(trip.startDate, draft.checkIn) - 1
              if (idx >= 0 && idx < days) setDay(idx)
            }
            setSearch(null)
            setPreset({
              kind: 'hotel',
              hotelDraft: {
                place: draft.city,
                note: `${draft.checkIn} ~ ${draft.checkOut}`,
              },
            })
          }}
          onPick={(offer, checkIn, checkOut) => {
            onChange(attachHotel(trip, offer, checkIn, checkOut))
            setSearch(null)
          }}
        />
      ) : null}
      {importOpen && !locked ? (
        <ImportDayModal
          currentTripId={trip.id}
          targetDayLabel={`${selected + 1}일차`}
          tripAdults={trip.adults}
          tripChildren={trip.children}
          ownTrips={ownTrips}
          onClose={() => setImportOpen(false)}
          onImport={(items) => {
            importItems(items)
            setImportOpen(false)
          }}
        />
      ) : null}
      {shareOpen && user && activeShareUrl ? (
        <div className="modal-back" role="presentation">
          <div className="modal share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-sheet-title">
            <h2 id="share-sheet-title">일정 공유</h2>
            <p className="muted">
              {trip.title || trip.destination} · {trip.startDate} – {trip.endDate}
            </p>
            <div className="share-sheet-actions">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  const url = activeShareUrl
                  void shareToKakao({
                    title: trip.title || '추천 일정',
                    text: trip.startDate && trip.endDate ? `${trip.startDate} – ${trip.endDate}` : trip.destination || '',
                    url,
                    imageUrl: coverShareUrl(trip.coverPhotoId) || undefined,
                  }).then(async (opened) => {
                    if (opened) {
                      setShareOpen(false)
                      return
                    }
                    await copyShareUrl(url)
                    setShareHint('링크를 복사했습니다. 카카오톡 대화창에 붙여 넣어 주세요.')
                    setShareOpen(false)
                    window.setTimeout(() => setShareHint(''), 4000)
                  })
                }}
              >
                카카오톡
              </button>
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  const url = activeShareUrl
                  openWebShare({
                    title: trip.title || '추천 일정',
                    text: trip.startDate && trip.endDate ? `${trip.startDate} – ${trip.endDate}` : trip.destination || '',
                    url,
                  })
                  setShareOpen(false)
                }}
              >
                Facebook
              </button>
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  const url = activeShareUrl
                  void copyShareUrl(url).then(() => {
                    setShareHint('링크를 복사했습니다.')
                    setShareOpen(false)
                    window.setTimeout(() => setShareHint(''), 2000)
                  })
                }}
              >
                링크 복사
              </button>
              <button className="btn ghost" type="button" onClick={() => setShareOpen(false)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {lightbox ? (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox.src} alt={lightbox.title} onClick={(e) => e.stopPropagation()} />
        </div>
      ) : null}
    </div>
    </PageShell>
  )
}
