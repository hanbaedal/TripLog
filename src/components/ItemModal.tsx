import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { FormEvent } from 'react'
import type {
  GalleryPhoto,
  ItemKind,
  MealSlot,
  ShoppingType,
  SightType,
  TransportMode,
  TripItem,
  User,
} from '../types'
import { ImagePicker } from './ImagePicker'
import { TimeStepper } from './TimeStepper'
import { SIGHT_TYPES, galleryCityLabel } from '../data/galleryTaxonomy.js'
import { buildGalleryFilter } from '../lib/galleryFilter'
import { findGalleryPhotoForTitle } from '../lib/galleryMatch'
import { loadGalleryPhotos, resolvePhotoSrc } from '../lib/galleryResolve'
import { loadTaxonomy, type TaxonomyRow } from '../lib/taxonomy'
import { KIND_LABEL, MEAL_LABEL, SHOPPING_LABEL, SHOPPING_TYPES, TRANSPORT_LABEL } from '../lib/costs'
import { composeFlightItem, parseFlightForm } from '../lib/flightFields'
import { itemBudget, normalizeTransportMode, parseMoneyValue, withItemBudget } from '../lib/tripItem'
import { moneyInputStep } from '../lib/market'
import { addMinutes } from '../lib/placeLeg'
import { defaultDuration } from '../lib/scheduleTime'
import { resolveTourBusCity } from '../data/krTourBusCatalog.js'
import { TourBusPicker } from './TourBusPicker'
import type { TourBusPick } from '../lib/tourbus'

type Props = {
  dayIndex: number
  initial?: TripItem
  preset?: {
    kind: ItemKind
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
  user?: User | null
  tripDestination?: string
  tripMarket?: 'kr' | 'cn'
  tripAdults?: number
  tripChildren?: number
  /** 같은 날 마지막 일정이 끝나는 시각. 새 일정의 시작으로 쓴다. */
  nextStart?: string
  onClose: () => void
  onSave: (item: TripItem) => void
  onDelete?: () => void
}

const KINDS: ItemKind[] = ['flight', 'transport', 'hotel', 'meal', 'sight', 'shopping', 'reserve']
const MEALS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack', 'drink', 'alcohol']
const MODES: TransportMode[] = [
  'train',
  'subway',
  'bus',
  'tourbus',
  'ferry',
  'taxi',
  'rentalcar',
  'walk',
  'other',
]

function needsSubMenu(kind: ItemKind): boolean {
  return kind === 'meal' || kind === 'sight' || kind === 'transport' || kind === 'shopping'
}

function defaultTime(kind: ItemKind, mealSlot?: MealSlot): string {
  if (kind === 'meal') {
    if (mealSlot === 'breakfast') return '08:00'
    if (mealSlot === 'lunch') return '12:30'
    if (mealSlot === 'dinner') return '18:30'
    if (mealSlot === 'snack' || mealSlot === 'drink') return '15:00'
    if (mealSlot === 'alcohol') return '19:00'
    return '21:30'
  }
  if (kind === 'flight') return '09:00'
  if (kind === 'hotel') return '15:00'
  if (kind === 'transport') return '09:30'
  if (kind === 'shopping') return '14:00'
  if (kind === 'reserve') return '21:00'
  return '10:30'
}

function DurationStepper({ minutes, onChange }: { minutes: number; onChange: (next: number) => void }) {
  const safe = Math.max(0, minutes)
  const hour = Math.floor(safe / 60)
  const minute = safe % 60

  function setParts(nextHour: number, nextMinute: number) {
    let hourValue = nextHour
    let minuteValue = nextMinute
    if (minuteValue >= 60) {
      hourValue += 1
      minuteValue = 0
    } else if (minuteValue < 0) {
      hourValue -= 1
      minuteValue = 55
    }
    hourValue = Math.max(0, Math.min(48, hourValue))
    onChange(hourValue * 60 + minuteValue)
  }

  return (
    <div className="time-stepper">
      <div className="time-stepper-row" role="group" aria-label="소요">
        <div className="stepper time-stepper-unit">
          <button type="button" aria-label="시간 감소" onClick={() => setParts(hour - 1, minute)}>
            −
          </button>
          <strong aria-live="polite">{String(hour).padStart(2, '0')}</strong>
          <button type="button" aria-label="시간 증가" onClick={() => setParts(hour + 1, minute)}>
            +
          </button>
          <span className="time-stepper-unit-label">시</span>
        </div>
        <div className="stepper time-stepper-unit">
          <button type="button" aria-label="분 감소" onClick={() => setParts(hour, minute - 5)}>
            −
          </button>
          <strong aria-live="polite">{String(minute).padStart(2, '0')}</strong>
          <button type="button" aria-label="분 증가" onClick={() => setParts(hour, minute + 5)}>
            +
          </button>
          <span className="time-stepper-unit-label">분</span>
        </div>
      </div>
    </div>
  )
}

function uid(): string {
  return crypto.randomUUID()
}

function buildItemPayload(
  base: Omit<TripItem, 'budgetCost' | 'cost'>,
  budgetCost: number,
  actualCost: number | undefined,
  actualPeople: number | undefined,
): TripItem {
  return withItemBudget(
    {
      ...base,
      actualCost,
      actualPeople,
    },
    budgetCost,
  )
}

export function ItemModal({
  dayIndex,
  initial,
  preset,
  user,
  tripDestination,
  tripMarket,
  tripAdults = 1,
  tripChildren = 0,
  nextStart,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const startKind = initial?.kind ?? preset?.kind ?? 'sight'
  const [kind, setKind] = useState<ItemKind>(startKind)
  const [menuLevel, setMenuLevel] = useState<'kind' | 'sub'>(() =>
    needsSubMenu(startKind) ? 'sub' : 'kind',
  )
  const [mealSlot, setMealSlot] = useState<MealSlot>(
    initial?.mealSlot ?? preset?.mealSlot ?? 'lunch',
  )
  const [sightType, setSightType] = useState<SightType | ''>(
    initial?.sightType ?? preset?.sightType ?? '',
  )
  const [transportMode, setTransportMode] = useState<TransportMode>(
    normalizeTransportMode(initial?.transportMode ?? preset?.transportMode) ?? 'train',
  )
  const [shoppingType, setShoppingType] = useState<ShoppingType>(
    initial?.shoppingType ?? preset?.shoppingType ?? 'mall',
  )
  const [sightTypes, setSightTypes] = useState<TaxonomyRow[]>(
    SIGHT_TYPES.map((row, index) => ({
      slug: row.slug,
      label: row.label,
      labelZh: row.labelZh,
      sort: index + 1,
    })),
  )
  const [time, setTime] = useState(
    initial?.time ?? nextStart ?? defaultTime(startKind, preset?.mealSlot),
  )
  const [duration, setDuration] = useState(
    initial?.durationMinutes ??
      defaultDuration(startKind, initial?.mealSlot ?? preset?.mealSlot, initial?.transportMode ?? preset?.transportMode),
  )
  const [title, setTitle] = useState(initial?.title ?? (startKind === 'reserve' ? '예비비' : ''))
  const [place, setPlace] = useState(initial?.place ?? preset?.hotelDraft?.place ?? '')
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '')
  const [note, setNote] = useState(
    initial?.note ?? preset?.flightDraft?.note ?? preset?.hotelDraft?.note ?? '',
  )
  const [photoId, setPhotoId] = useState(initial?.photoId ?? '')
  const [photoSrc, setPhotoSrc] = useState(initial?.photo ?? '')
  const [photoManual, setPhotoManual] = useState(Boolean(initial?.photoId))
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([])
  const [budgetCost, setBudgetCost] = useState(() =>
    initial ? String(itemBudget(initial) || '') : '',
  )
  const [actualCost, setActualCost] = useState(
    initial?.actualCost != null ? String(initial.actualCost) : '',
  )
  const [actualPeople, setActualPeople] = useState(
    initial?.actualPeople != null ? String(initial.actualPeople) : '',
  )
  const [tourBusOpen, setTourBusOpen] = useState(false)
  const market = tripMarket === 'kr' ? 'kr' : 'cn'
  const costStep = moneyInputStep(market)

  useEffect(() => {
    void loadTaxonomy(market).then((bundle) => {
      if (bundle.sightTypes.length) setSightTypes(bundle.sightTypes)
    })
  }, [tripMarket])

  useEffect(() => {
    void loadGalleryPhotos().then(setGalleryPhotos)
  }, [])

  useEffect(() => {
    const canPhoto =
      kind === 'sight' || kind === 'meal' || kind === 'hotel' || kind === 'transport' || kind === 'shopping'
    if (!canPhoto || photoManual) return
    const match = findGalleryPhotoForTitle(title, galleryPhotos, kind)
    setPhotoId(match?.id || '')
    setPhotoSrc('')
  }, [galleryPhotos, kind, photoManual, title])

  const galleryPickFilter = useMemo(
    () =>
      buildGalleryFilter({
        itemKind: kind,
        tripDestination,
        place,
        itemTitle: title,
        sightType: kind === 'sight' ? sightType : '',
        market,
      }),
    [kind, tripDestination, place, title, sightType, market],
  )

  const parsed = parseFlightForm(initial?.kind === 'flight' ? initial : undefined)
  const [departTerminal, setDepartTerminal] = useState(parsed.departTerminal)
  const [destination, setDestination] = useState(
    parsed.destination || preset?.flightDraft?.destination || '',
  )
  const [arriveTime, setArriveTime] = useState(parsed.arriveTime)
  const [arriveTerminal, setArriveTerminal] = useState(parsed.arriveTerminal)
  const [flightNo, setFlightNo] = useState(parsed.flightNo)
  const [airline, setAirline] = useState(parsed.airline)

  function changeKind(next: ItemKind) {
    setKind(next)
    if (!initial && !nextStart) setTime(defaultTime(next, mealSlot))
    if (!initial) setDuration(defaultDuration(next, mealSlot, transportMode))
    if (needsSubMenu(next)) setMenuLevel('sub')
    else setMenuLevel('kind')
  }

  function changeMeal(next: MealSlot) {
    setMealSlot(next)
    if (!initial && !nextStart) setTime(defaultTime('meal', next))
    if (!initial) setDuration(defaultDuration('meal', next, transportMode))
  }

  function parseMoney(raw: string): number {
    return parseMoneyValue(raw)
  }

  function parseOptionalCount(raw: string): number | undefined {
    const trimmed = raw.trim()
    if (!trimmed) return undefined
    const n = parseMoneyValue(trimmed)
    return n > 0 ? n : undefined
  }

  function applyTourBusPick(pick: TourBusPick) {
    setTitle(pick.title)
    setPhotoManual(false)
    setTime(pick.time)
    setPlace(pick.place)
    setNote(pick.note)
    setTransportMode('tourbus')
    if (pick.budgetKrw) setBudgetCost(String(pick.budgetKrw))
    setTourBusOpen(false)
  }

  const tourBusCityHint =
    resolveTourBusCity(tripDestination) ||
    resolveTourBusCity(title) ||
    resolveTourBusCity(place) ||
    tripDestination ||
    ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    const budget = parseMoney(budgetCost)
    const actual = parseOptionalCount(actualCost)
    const people = parseOptionalCount(actualPeople)

    if (kind === 'flight') {
      const composed = composeFlightItem({
        departTime: time,
        departTerminal,
        destination,
        arriveTime,
        arriveTerminal,
        flightNo,
        airline,
      })
      if (!composed.flight.flightNo && !composed.flight.destination) return
      onSave(
        buildItemPayload(
          {
            id: initial?.id ?? uid(),
            dayIndex: initial?.dayIndex ?? dayIndex,
            time: composed.time,
            kind: 'flight',
            title: composed.title,
            place: composed.place,
            subtitle: composed.subtitle,
            note: note.trim() || undefined,
            flight: composed.flight,
            source: initial?.source,
          },
          budget,
          actual,
          people,
        ),
      )
      return
    }

    const trimmed = title.trim()
    if (!trimmed) return
    const canPhoto =
      kind === 'sight' ||
      kind === 'meal' ||
      kind === 'hotel' ||
      kind === 'transport' ||
      kind === 'shopping'
    const matched = canPhoto && !photoManual ? findGalleryPhotoForTitle(trimmed, galleryPhotos, kind) : undefined
    const nextPhotoId = canPhoto ? (photoManual ? photoId.trim() || undefined : matched?.id) : undefined
    let nextPhoto = canPhoto && photoManual ? photoSrc.trim() || undefined : undefined
    if (nextPhotoId) {
      try {
        const rows = await loadGalleryPhotos()
        nextPhoto = resolvePhotoSrc(nextPhotoId, rows, nextPhoto) || nextPhoto
      } catch {
        /* 갤러리 조회 실패 시 이미 캐시된 photoSrc 유지 */
      }
    } else {
      nextPhoto = undefined
    }
    onSave(
      buildItemPayload(
        {
          id: initial?.id ?? uid(),
          dayIndex: initial?.dayIndex ?? dayIndex,
          time,
          durationMinutes: duration > 0 ? duration : undefined,
          kind,
          title: trimmed,
          place: place.trim() || undefined,
          subtitle: subtitle.trim() || undefined,
          note: note.trim() || undefined,
          mealSlot: kind === 'meal' ? mealSlot : undefined,
          sightType: kind === 'sight' && sightType ? sightType : undefined,
          shoppingType: kind === 'shopping' ? shoppingType : undefined,
          transportMode: kind === 'transport' ? transportMode : undefined,
          photoId: nextPhotoId,
          photo: nextPhoto,
          source: initial?.source,
        },
        budget,
        actual,
        people,
      ),
    )
  }

  return (
    <>
      <div className="modal-back" role="presentation">
        <form
          className="modal item-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-modal-title"
          onClick={(e) => e.stopPropagation()}
          onSubmit={submit}
        >
        <h2 id="item-modal-title">{initial ? '일정 수정' : '일정 추가'}</h2>

        {menuLevel === 'kind' ? (
          <div className="kind-grid">
            {KINDS.map((k) => (
              <button
                key={k}
                type="button"
                className={kind === k ? 'on' : ''}
                onClick={() => changeKind(k)}
              >
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        ) : (
          <div className="item-modal-subhead">
            <button className="btn ghost item-modal-back" type="button" onClick={() => setMenuLevel('kind')}>
              ← 항목
            </button>
            <span className="item-modal-subtitle">{KIND_LABEL[kind]}</span>
          </div>
        )}

        {menuLevel === 'sub' && kind === 'meal' ? (
          <div className="slot-grid">
            {MEALS.map((slot) => (
              <button
                key={slot}
                type="button"
                className={mealSlot === slot ? 'on' : ''}
                onClick={() => changeMeal(slot)}
              >
                {MEAL_LABEL[slot]}
              </button>
            ))}
          </div>
        ) : null}

        {menuLevel === 'sub' && kind === 'sight' ? (
          <div className="slot-grid slot-grid-wide">
            {sightTypes.map((row) => (
              <button
                key={row.slug}
                type="button"
                className={sightType === row.slug ? 'on' : ''}
                onClick={() => setSightType(row.slug as SightType)}
              >
                {row.label}
              </button>
            ))}
          </div>
        ) : null}

        {menuLevel === 'sub' && kind === 'transport' ? (
          <>
            <p className="muted item-kr-transport-tip">
              국제·국내 <strong>항공권</strong>은 위 「항공」 항목으로 넣어 주세요. 교통은 기차·버스·택시·렌터카·페리 등 현지 이동용입니다.
            </p>
            <div className="slot-grid slot-grid-wide">
              {MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={transportMode === mode ? 'on' : ''}
                  onClick={() => setTransportMode(mode)}
                >
                  {TRANSPORT_LABEL[mode]}
                </button>
              ))}
            </div>
            {tripMarket === 'kr' && transportMode === 'tourbus' ? (
              <div className="tourbus-picker-launch">
                <button className="btn ghost" type="button" onClick={() => setTourBusOpen(true)}>
                  도시 → 코스 → 시간에서 선택
                </button>
                <p className="muted item-kr-transport-tip">
                  서울·부산·제주·경주·전주·동해 참고 일정입니다. 선택한 내용만 내 여행에 저장됩니다.
                </p>
              </div>
            ) : tripMarket === 'kr' ? (
              <p className="muted item-kr-transport-tip">
                제주: 항공+렌터카 · 권역 이동: KTX·ITX·고속버스 · 수도권: 지하철·카셰어링 · 외곽: 자차·렌터카
              </p>
            ) : null}
          </>
        ) : null}

        {menuLevel === 'sub' && kind === 'shopping' ? (
          <div className="slot-grid slot-grid-wide">
            {SHOPPING_TYPES.map((row) => (
              <button
                key={row.slug}
                type="button"
                className={shoppingType === row.slug ? 'on' : ''}
                onClick={() => setShoppingType(row.slug)}
              >
                {row.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className={kind === 'flight' ? 'form-grid flight-fields' : 'form-grid'}>
          {kind === 'flight' ? (
            <>
              <label className="span-2">
                출발시간
                <TimeStepper value={time} onChange={setTime} required />
              </label>
              <label>
                출발 터미널
                <input
                  value={departTerminal}
                  onChange={(e) => setDepartTerminal(e.target.value)}
                  placeholder="T1, T2"
                />
              </label>
              <label className="span-2">
                목적지
                <input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="北京 다싱 (PKX)"
                  required
                />
              </label>
              <label className="span-2">
                도착시간
                <TimeStepper value={arriveTime || '12:00'} onChange={setArriveTime} />
              </label>
              <label>
                도착 터미널
                <input
                  value={arriveTerminal}
                  onChange={(e) => setArriveTerminal(e.target.value)}
                  placeholder="있으면 입력"
                />
              </label>
              <label>
                운항편명
                <input
                  value={flightNo}
                  onChange={(e) => setFlightNo(e.target.value)}
                  placeholder="CZ316"
                  required
                />
              </label>
              <label>
                항공사
                <input
                  value={airline}
                  onChange={(e) => setAirline(e.target.value)}
                  placeholder="중국남방항공"
                />
              </label>
            </>
          ) : (
            <>
              <label>
                시작
                <TimeStepper value={time} onChange={setTime} required />
              </label>
              <label>
                소요
                <DurationStepper minutes={duration} onChange={setDuration} />
              </label>
              <label className="span-2">
                끝
                <input value={duration > 0 ? addMinutes(time, duration) : time} readOnly />
              </label>
              <label>
                제목
                <input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    setPhotoManual(false)
                  }}
                  placeholder={
                    kind === 'hotel'
                      ? '예: 난바 오리엔탈 호텔'
                      : kind === 'meal'
                        ? '예: 구로몬 시장 모둠'
                        : kind === 'transport'
                          ? tripMarket === 'kr'
                            ? '예: KTX 경주 · 제주 렌터카 하루'
                            : '예: 난카이 라피트'
                          : kind === 'shopping'
                            ? `예: ${SHOPPING_LABEL[shoppingType]}`
                            : kind === 'reserve'
                              ? '예: 예비비'
                              : '예: 오사카성'
                  }
                  required
                />
              </label>
              <label>
                장소 · 구간
                <input
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  placeholder={tripDestination ? `${tripDestination} 안의 주소·역·공항` : '주소, 역, 공항 코드'}
                />
              </label>
              <label>
                보조 정보
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="객실 타입, 메뉴 등"
                />
              </label>
            </>
          )}

          <fieldset className="span-2 item-cost-fieldset">
            <legend>예산 (여행 전)</legend>
            <div className="item-cost-row">
              <label>
                비용 (원, 일행 합계)
                <input
                  type="number"
                  min="0"
                  step={costStep}
                  value={budgetCost}
                  onChange={(e) => setBudgetCost(e.target.value)}
                  placeholder="0"
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="span-2 item-cost-fieldset item-cost-actual">
            <legend>집행 (여행 후)</legend>
            <div className="item-cost-row">
              <label>
                실제 비용 (원, 일행 합계)
                <input
                  type="number"
                  min="0"
                  step={costStep}
                  value={actualCost}
                  onChange={(e) => setActualCost(e.target.value)}
                  placeholder="미입력"
                />
              </label>
              <label>
                실제 인원 (명)
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={actualPeople}
                  onChange={(e) => setActualPeople(e.target.value)}
                  placeholder="미입력"
                />
              </label>
            </div>
          </fieldset>

          {kind === 'sight' ||
          kind === 'meal' ||
          kind === 'hotel' ||
          kind === 'transport' ||
          kind === 'shopping' ? (
            <div className="span-2">
              <ImagePicker
                photoId={photoId}
                pendingSrc={photoSrc || undefined}
                allowUpload={false}
                linkHint="새 사진은 갤러리 → 사진 올리기에서 먼저 등록한 뒤, 여기서 갤러리에서 선택하세요."
                onChange={(id, pending, city) => {
                  setPhotoManual(true)
                  setPhotoId(id)
                  if (city) {
                    const label = galleryCityLabel(city)
                    if (label) {
                      setPlace((current) => {
                        const trimmed = current.trim()
                        if (!trimmed || trimmed === tripDestination) return label
                        return current
                      })
                    }
                  }
                  if (pending?.src) {
                    setPhotoSrc(pending.src)
                    return
                  }
                  if (!id) {
                    setPhotoSrc('')
                    return
                  }
                  void loadGalleryPhotos().then((rows) => {
                    setPhotoSrc(resolvePhotoSrc(id, rows) || '')
                  })
                }}
                user={user ?? null}
                defaultTitle={title}
                scope="all"
                itemKind={kind}
                tripDestination={tripDestination}
                tripMarket={market}
                place={place}
                sightType={kind === 'sight' ? sightType : ''}
                itemTitle={title}
                filter={galleryPickFilter}
                galleryFilterPick
              />
            </div>
          ) : null}
          <label className={kind === 'flight' ? 'span-2' : undefined}>
            메모
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
        <div className="modal-actions">
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn ghost" type="button" onClick={onClose}>
              취소
            </button>
            {onDelete ? (
              <button className="btn ghost" type="button" onClick={onDelete}>
                삭제
              </button>
            ) : null}
          </div>
          <button className="btn" type="submit">
            저장
          </button>
        </div>
        </form>
      </div>
      {tourBusOpen
        ? createPortal(
            <TourBusPicker
              initialCity={tourBusCityHint}
              tripAdults={tripAdults}
              tripChildren={tripChildren}
              onClose={() => setTourBusOpen(false)}
              onPick={applyTourBusPick}
            />,
            document.body,
          )
        : null}
    </>
  )
}
