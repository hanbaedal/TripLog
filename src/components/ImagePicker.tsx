import { useEffect, useMemo, useRef, useState } from 'react'
import type { ItemKind } from '../types'
import {
  buildGalleryFilter,
  filteredPickablePhotos,
  loadGalleryPhotos,
  galleryMediaSrc,
  resolvePhotoSrc,
  uploadGalleryImage,
  type GalleryFilter,
  type GalleryUploadMeta,
} from '../lib/galleryResolve'
import { compressImage } from '../lib/imageFile'
import { photoTaxonomyLabel } from '../lib/galleryFilter'
import {
  galleryCategoryLabel,
  galleryCityLabel,
  sightTypeLabel,
} from '../data/galleryTaxonomy.js'
import type { GalleryPhoto, User } from '../types'
import type { Market } from '../lib/market'

type Props = {
  photoId: string
  pendingSrc?: string
  onChange: (photoId: string, pending?: { src: string } | null) => void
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
}: Props) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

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

  useEffect(() => {
    void loadGalleryPhotos().then(setPhotos)
  }, [])

  const { items: choices, relaxed } = useMemo(
    () => filteredPickablePhotos(photos, user, scope, filter, tripMarket),
    [photos, user, scope, filter, tripMarket],
  )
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
    onChange(id, null)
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
      <button className="btn ghost" type="button" disabled={disabled || busy} onClick={() => setOpen(true)}>
        갤러리에서 선택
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

      {open ? (
        <div className="modal-back" onClick={() => setOpen(false)} role="presentation">
          <div className="modal image-picker-modal" role="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>갤러리에서 선택</h3>
            {filter && (filter.city || filter.category) ? (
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
        </div>
      ) : null}
    </div>
  )
}
