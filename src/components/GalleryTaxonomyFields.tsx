import { useEffect, useMemo, useState } from 'react'
import type { GalleryCategory, Market, SightType } from '../types'
import {
  loadTaxonomy,
  nextTaxonomySort,
  removeTaxonomyRow,
  saveTaxonomyRow,
  type TaxonomyBundle,
  type TaxonomyRow,
} from '../lib/taxonomy'

function sortByLabel(rows: TaxonomyRow[]): TaxonomyRow[] {
  return [...rows].sort((a, b) => a.label.localeCompare(b.label, 'ko'))
}

type Props = {
  market?: Market
  city: string
  category: GalleryCategory | ''
  sightType: SightType | ''
  onCity: (value: string) => void
  onCategory: (value: GalleryCategory | '') => void
  onSightType: (value: SightType | '') => void
  canDelete?: boolean
  disabled?: boolean
  compact?: boolean
}

function makeSlug(kind: 'city' | 'category', market: Market, label: string): string {
  const ascii = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const prefix = kind === 'city' && market === 'kr' ? 'kr-' : ''
  if (ascii && ascii !== 'other') return `${prefix}${ascii}`
  const tag = kind === 'city' ? 'city' : 'cat'
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  return `${prefix}${tag}-${stamp}`
}

export function GalleryTaxonomyFields({
  market = 'cn',
  city,
  category,
  sightType,
  onCity,
  onCategory,
  onSightType,
  canDelete = false,
  disabled,
  compact = false,
}: Props) {
  const [taxonomy, setTaxonomy] = useState<TaxonomyBundle | null>(null)
  const [adding, setAdding] = useState<null | 'city' | 'category'>(null)
  const [newLabel, setNewLabel] = useState('')
  const [saving, setSaving] = useState(false)
  const [addError, setAddError] = useState('')

  useEffect(() => {
    void loadTaxonomy(market).then(setTaxonomy)
  }, [market])

  // 등록 화면의 도시·분류는 가나다순으로 보여준다 (서버 정렬 번호와 무관)
  const cities = useMemo(() => sortByLabel(taxonomy?.cities ?? []), [taxonomy])
  const categories = useMemo(() => sortByLabel(taxonomy?.categories ?? []), [taxonomy])
  const sightTypes = taxonomy?.sightTypes ?? []

  function openAdd(kind: 'city' | 'category') {
    setAdding((prev) => (prev === kind ? null : kind))
    setNewLabel('')
    setAddError('')
  }

  async function submitAdd() {
    if (!adding || saving) return
    const label = newLabel.trim()
    if (!label) {
      setAddError(adding === 'city' ? '추가할 도시 이름을 입력하세요.' : '추가할 분류 이름을 입력하세요.')
      return
    }
    const existingRows = adding === 'city' ? cities : categories
    const duplicate = existingRows.find((row) => row.label.trim().toLowerCase() === label.toLowerCase())
    if (duplicate) {
      if (adding === 'city') onCity(duplicate.slug)
      else onCategory(duplicate.slug as GalleryCategory)
      setAdding(null)
      setNewLabel('')
      setAddError('')
      return
    }
    setSaving(true)
    setAddError('')
    try {
      const slug = makeSlug(adding, market, label)
      const next = await saveTaxonomyRow({
        market,
        kind: adding,
        slug,
        label,
        sort: nextTaxonomySort(existingRows),
      })
      setTaxonomy(next)
      if (adding === 'city') onCity(slug)
      else onCategory(slug as GalleryCategory)
      setAdding(null)
      setNewLabel('')
    } catch (err) {
      setAddError(err instanceof Error ? err.message : '추가하지 못했습니다.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(kind: 'city' | 'category', slug: string) {
    if (!slug || saving) return
    const rows = kind === 'city' ? cities : categories
    const label = rows.find((row) => row.slug === slug)?.label || slug
    const kindName = kind === 'city' ? '도시' : '분류'
    if (!window.confirm(`"${label}" ${kindName}를 삭제할까요?`)) return
    setSaving(true)
    setAddError('')
    try {
      const next = await removeTaxonomyRow(market, kind, slug)
      setTaxonomy(next)
      if (kind === 'city') onCity('')
      else onCategory('')
    } catch (err) {
      setAddError(err instanceof Error ? err.message : '삭제하지 못했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={compact ? 'gallery-taxonomy-compact' : 'gallery-taxonomy-stack'}>
      <div className="gallery-taxonomy-row">
        <label>
          <span className="gallery-taxonomy-field-head">
            <span>도시</span>
            <span className="gallery-taxonomy-head-actions">
              {canDelete && city ? (
                <button
                  type="button"
                  className="gallery-taxonomy-add-btn gallery-taxonomy-del-btn"
                  onClick={() => void handleDelete('city', city)}
                  disabled={disabled || saving}
                >
                  삭제
                </button>
              ) : null}
              <button
                type="button"
                className="gallery-taxonomy-add-btn"
                onClick={() => openAdd('city')}
                disabled={disabled || saving}
              >
                {adding === 'city' ? '닫기' : '+ 도시 추가'}
              </button>
            </span>
          </span>
          <select value={city} onChange={(e) => onCity(e.target.value)} required disabled={disabled}>
            <option value="">선택</option>
            {cities.map((row) => (
              <option key={row.slug} value={row.slug}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="gallery-taxonomy-field-head">
            <span>분류</span>
            <span className="gallery-taxonomy-head-actions">
              {canDelete && category ? (
                <button
                  type="button"
                  className="gallery-taxonomy-add-btn gallery-taxonomy-del-btn"
                  onClick={() => void handleDelete('category', category)}
                  disabled={disabled || saving}
                >
                  삭제
                </button>
              ) : null}
              <button
                type="button"
                className="gallery-taxonomy-add-btn"
                onClick={() => openAdd('category')}
                disabled={disabled || saving}
              >
                {adding === 'category' ? '닫기' : '+ 분류 추가'}
              </button>
            </span>
          </span>
          <select
            value={category}
            onChange={(e) => onCategory(e.target.value as GalleryCategory | '')}
            required
            disabled={disabled}
          >
            <option value="">선택</option>
            {categories.map((row) => (
              <option key={row.slug} value={row.slug}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {adding ? (
        <div className="gallery-taxonomy-add-box">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void submitAdd()
              }
            }}
            placeholder={adding === 'city' ? '새 도시 이름 (예: 선전)' : '새 분류 이름 (예: 쇼핑)'}
            disabled={saving}
            autoFocus
          />
          <button
            type="button"
            className="btn"
            onClick={() => void submitAdd()}
            disabled={saving}
          >
            {saving ? '추가 중…' : '추가'}
          </button>
        </div>
      ) : null}
      {addError ? <p className="gallery-taxonomy-add-error">{addError}</p> : null}
      {category === 'sight' ? (
        <label>
          관광 유형
          <select
            value={sightType}
            onChange={(e) => onSightType(e.target.value as SightType | '')}
            disabled={disabled}
          >
            <option value="">선택(선택)</option>
            {sightTypes.map((row) => (
              <option key={row.slug} value={row.slug}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  )
}
