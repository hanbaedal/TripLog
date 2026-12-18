import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ItemKind } from '../types'
import {
  buildGalleryFilter,
  filteredPickablePhotos,
  invalidateGalleryCache,
  loadGalleryPhotos,
  galleryMediaSrc,
  resolvePhotoSrc,
  uploadGalleryImage,
  type GalleryFilter,
  type GalleryUploadMeta,
} from '../lib/galleryResolve'
import { compressImage } from '../lib/imageFile'
import { photoTaxonomyLabel } from '../lib/galleryFilter'
import { galleryPhotoMarket } from '../lib/market'
import { loadTaxonomy, type TaxonomyRow } from '../lib/taxonomy'
import {
  GALLERY_CATEGORIES,
  galleryCategoryLabel,
  galleryCityLabel,
  sightTypeLabel,
} from '../data/galleryTaxonomy.js'
import type { GalleryCategory, GalleryPhoto, User } from '../types'
import type { Market } from '../lib/market'

type Props = {
  photoId: string
  pendingSrc?: string
  onChange: (photoId: string, pending?: { src: string } | null, city?: string) => void
  user: User | null
  label?: string
  defaultTitle?: string
  disabled?: boolean
  deferUpload?: boolean
  scope?: 'default' | 'mine' | 'all'
  uploadMeta?: GalleryUploadMeta
  filter?: GalleryFilter
  itemKind?: ItemKind
  tripDestination?: string
  itemTitle?: string
  tripMarket?: Market
  place?: string
  sightType?: string
  compact?: boolean
  /** false면 PC 업로드 숨김 — 갤러리에서 선택(링크)만 */
  allowUpload?: boolean
  linkHint?: string
  /** 갤러리 모달에서 지역·분류 직접 선택 (일정 등록) */
  galleryFilterPick?: boolean
  pickLabel?: string
}

export function ImagePicker({
  photoId,
  pendingSrc,
  onChange,
  user,
  label = '사진',
  defaultTitle,
  disabled,
  deferUpload,
  scope = 'default',
  uploadMeta,
  filter: filterProp,
  itemKind,
  tripDestination,
  itemTitle,
  tripMarket,
  place,
  sightType,
  compact = false,
  allowUpload = true,
  linkHint,
  galleryFilterPick = false,
  pickLabel = '갤러리에서 선택',
}: Props) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadingPhotos, setLoadingPhotos] = useState(false)
  const [error, setError] = useState('')
  const [cityPick, setCityPick] = useState('')
  const [categoryPick, setCategoryPick] = useState<GalleryCategory | ''>('')
  const [cities, setCities] = useState<TaxonomyRow[]>([])
  const [categories, setCategories] = useState<TaxonomyRow[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const market = tripMarket === 'kr' ? 'kr' : 'cn'

  const filter = useMemo(
    () =>
      filterProp ??
      buildGalleryFilter({
        itemKind,
        tripDestination,
        place,
        itemTitle,
        sightType: sightType as import('../types').SightType | '',
        market: tripMarket,
      }),
    [filterProp, itemKind, tripDestination, place, itemTitle, sightType, tripMarket],
  )

  async function refreshPhotos(force = false) {
    setLoadingPhotos(true)
    try {
      if (force) invalidateGalleryCache()
      setPhotos(await loadGalleryPhotos())
    } catch {
      setPhotos([])
    } finally {
      setLoadingPhotos(false)
    }
  }

  useEffect(() => {
    void refreshPhotos()
  }, [])

  useEffect(() => {
    if (!galleryFilterPick || !open) return
    void loadTaxonomy(market).then((bundle) => {
      if (bundle.cities.length) setCities(bundle.cities)
      if (bundle.categories.length) setCategories(bundle.categories)
    })
  }, [galleryFilterPick, open, market])

  const activeFilter = useMemo((): GalleryFilter | undefined => {
    if (!galleryFilterPick) return filter
    const next: GalleryFilter = {}
    if (cityPick) next.city = cityPick
    if (categoryPick) next.category = categoryPick
    return Object.keys(next).length ? next : undefined
  }, [galleryFilterPick, filter, cityPick, categoryPick])

  const marketPhotos = useMemo(
    () => photos.filter((row) => galleryPhotoMarket(row) === market),
    [photos, market],
  )

  const cityOptions = useMemo(() => {
    const slugs = new Set(marketPhotos.map((photo) => photo.city || (market === 'kr' ? 'kr-seoul' : 'dalian')))
    const options: { slug: string; label: string }[] = []
    // 사진 유무와 관계없이 해당 시장 지역 목록 표시
    for (const city of cities) {
      options.push({ slug: city.slug, label: city.label })
      slugs.delete(city.slug)
    }
    for (const slug of slugs) {
      options.push({ slug, label: galleryCityLabel(slug) || slug })
    }
    return options.sort((a, b) => a.label.localeCompare(b.label, 'ko'))
  }, [marketPhotos, cities, market])

  /** 지역(전체 포함)과 무관하게 관광·음식·호텔·교통·항공 전체 표시 (가나다순) */
  const categoryOptions = useMemo(() => {
    const base = categories.length
      ? categories
      : GALLERY_CATEGORIES.map((row, index) => ({
          slug: row.slug,
          label: row.label,
          labelZh: row.labelZh || '',
          sort: index + 1,
        }))
    return [...base].sort((a, b) => a.label.localeCompare(b.label, 'ko'))
  }, [categories])

  const { items: choices, relaxed } = useMemo(
    () =>
      filteredPickablePhotos(photos, user, scope, activeFilter, market, {
        relax: galleryFilterPick ? false : undefined,
      }),
    [photos, user, scope, activeFilter, market, galleryFilterPick],
  )

  function openPicker() {
    if (galleryFilterPick) {
      // 전체·전체로 열어 사진이 바로 보이게 함
      setCityPick('')
      setCategoryPick('')
    }
    setOpen(true)
    void refreshPhotos(true)
  }

  function applySuggestedFilter() {
    setCityPick(filter?.city || '')
    setCategoryPick((filter?.category as GalleryCategory | undefined) || '')
  }

  function clearPickerFilter() {
    setCityPick('')
    setCategoryPick('')
  }
  const preview = pendingSrc || resolvePhotoSrc(photoId, photos)

  async function onPc(file: File | undefined) {
    if (!allowUpload || !file || disabled) return
    if (!user) {
      setError('로그인 후 PC에서 사진을 올릴 수 있습니다.')
      return
    }
    setBusy(true)
    setError('')
    try {
      // 일정·갤러리 모두 PC 선택 시 갤러리에 즉시 저장 (deferUpload는 작성 폼 임시용)
      if (deferUpload) {
        const src = await compressImage(file)
        onChange('', { src })
      } else {
        if (!uploadMeta?.city || !uploadMeta?.category) {
          throw new Error('도시·분류 정보가 없어 갤러리에 저장할 수 없습니다. 여행지와 항목을 확인해 주세요.')
        }
        const saved = await uploadGalleryImage(file, user, defaultTitle, uploadMeta)
        const rows = await loadGalleryPhotos()
        setPhotos(rows)
        onChange(saved.id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '사진을 올리지 못했습니다.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function pick(id: string) {
    const photo = photos.find((row) => row.id === id)
    onChange(id, null, photo?.city || '')
    setOpen(false)
    setError('')
  }

  const pcDisabled =
    disabled || busy || !user || (!deferUpload && (!uploadMeta?.city || !uploadMeta?.category))

  const previewSrc = preview ? galleryMediaSrc(preview) : ''

  const actions = (
    <div className="nav-actions image-picker-actions">
      {allowUpload ? (
        <button className="btn ghost" type="button" disabled={pcDisabled} onClick={() => fileRef.current?.click()}>
          PC에서 선택
        </button>
      ) : null}
      <button className="btn ghost" type="button" disabled={disabled || busy} onClick={openPicker}>
        {pickLabel}
      </button>
    </div>
  )

  return (
    <div className={compact ? 'image-picker image-picker-compact' : 'image-picker'}>
      {compact ? (
        <div className="image-picker-body">
          <div className="image-picker-thumb" aria-label={label}>
            {previewSrc ? (
              <img className="image-picker-thumb-img" src={previewSrc} alt="" />
            ) : (
              <span className="image-picker-thumb-empty">미리보기</span>
            )}
          </div>
          {actions}
        </div>
      ) : (
        <>
          <span className="image-picker-label">{label}</span>
          {previewSrc ? <img className="gallery-preview" src={previewSrc} alt="" /> : null}
          {actions}
        </>
      )}
      {allowUpload ? (
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void onPc(e.target.files?.[0])}
        />
      ) : null}
      {error ? <p className="muted">{error}</p> : null}
      {!allowUpload && linkHint ? <p className="muted">{linkHint}</p> : null}
      {allowUpload && !user ? <p className="muted">PC 업로드는 로그인 후 이용할 수 있습니다.</p> : null}
      {allowUpload && scope === 'mine' && user && (!uploadMeta?.city || !uploadMeta?.category) ? (
        <p className="muted">PC 업로드 전에 도시와 분류를 선택해 주세요.</p>
      ) : null}

      {open
        ? createPortal(
            <div className="modal-back" onClick={() => setOpen(false)} role="presentation">
              <div className="modal image-picker-modal" role="dialog" onClick={(e) => e.stopPropagation()}>
                <h3>갤러리에서 선택</h3>
                {galleryFilterPick ? (
                  <>
                    <div className="gallery-list-filters image-picker-filters">
                      <label>
                        지역
                        <select value={cityPick} onChange={(e) => setCityPick(e.target.value)}>
                          <option value="">전체</option>
                          {cityOptions.map((row) => (
                            <option key={row.slug} value={row.slug}>
                              {row.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        분류
                        <select
                          value={categoryPick}
                          onChange={(e) => setCategoryPick(e.target.value as GalleryCategory | '')}
                        >
                          <option value="">전체</option>
                          {categoryOptions.map((row) => (
                            <option key={row.slug} value={row.slug}>
                              {row.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="image-picker-filter-actions">
                      {(filter?.city || filter?.category) && (cityPick || categoryPick) ? (
                        <button className="btn ghost" type="button" onClick={clearPickerFilter}>
                          전체 보기
                        </button>
                      ) : null}
                      {filter?.city || filter?.category ? (
                        <button className="btn ghost" type="button" onClick={applySuggestedFilter}>
                          여행지 기준으로
                        </button>
                      ) : null}
                    </div>
                    <p className="muted gallery-filter-hint">
                      지역·분류를 각각 고르거나 전체로 둘 수 있습니다.
                      {choices.length ? ` · ${choices.length}장` : ''}
                    </p>
                    {loadingPhotos ? (
                      <p className="muted image-picker-filter-note">사진을 불러오는 중…</p>
                    ) : !choices.length ? (
                      <p className="muted image-picker-filter-note">선택한 조건에 맞는 사진이 없습니다.</p>
                    ) : null}
                  </>
                ) : filter && (filter.city || filter.category) ? (
                  <p className="muted image-picker-filter-note">
                    {relaxed ? '맞는 사진이 적어 범위를 넓혔습니다. ' : '추천: '}
                    {filter.city ? galleryCityLabel(filter.city) : '전체 도시'}
                    {' · '}
                    {filter.category ? galleryCategoryLabel(filter.category) : '전체 분류'}
                    {filter.sightType ? ` · ${sightTypeLabel(filter.sightType)}` : ''}
                  </p>
                ) : null}
                <div className="image-picker-grid">
                  {choices.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      className={photo.id === photoId ? 'image-picker-cell on' : 'image-picker-cell'}
                      onClick={() => pick(photo.id)}
                    >
                      <div className="image-picker-cell-thumb">
                        {photo.mediaMissing ? (
                          <div className="safe-image-missing" />
                        ) : (
                          <img src={galleryMediaSrc(photo.src)} alt={photo.title} />
                        )}
                      </div>
                      <span>{photo.title}</span>
                      <small>{photoTaxonomyLabel(photo)}</small>
                    </button>
                  ))}
                </div>
                <div className="nav-actions">
                  <button className="btn ghost" type="button" onClick={() => setOpen(false)}>
                    닫기
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
