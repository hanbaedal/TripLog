import type { ItemKind } from '../types'
import {
  GALLERY_CATEGORIES,
  GALLERY_CITIES,
  SIGHT_TYPES,
  citySlugFromPlace,
  galleryCategoryLabel,
  galleryCityLabel,
  guessSightType,
  normalizeCity,
  normalizeGalleryCategory,
  normalizeSightType,
  sightTypeLabel,
} from '../data/galleryTaxonomy.js'
import type { GalleryCategory, GalleryPhoto, SightType } from '../types'
import type { Market } from './market'
import { galleryPhotoMatchesCity } from './galleryCityMatch'

export {
  GALLERY_CATEGORIES,
  GALLERY_CITIES,
  SIGHT_TYPES,
  citySlugFromPlace,
  galleryCategoryLabel,
  galleryCityLabel,
  guessSightType,
  normalizeCity,
  normalizeGalleryCategory,
  normalizeSightType,
  sightTypeLabel,
}

export type GalleryFilter = {
  city?: string
  category?: GalleryCategory | ItemKind
  sightType?: SightType
}

export function itemKindToGalleryCategory(kind?: ItemKind): GalleryCategory | undefined {
  if (!kind) return undefined
  if (kind === 'flight') return 'flight'
  // 쇼핑 사진은 관광 분류 갤러리를 함께 사용
  if (kind === 'shopping') return 'sight'
  if (kind === 'reserve') return undefined
  return kind
}

export function filterGalleryPhotos(
  photos: GalleryPhoto[],
  filter?: GalleryFilter,
  opts?: { relax?: boolean },
): { items: GalleryPhoto[]; relaxed: boolean } {
  if (!filter?.city && !filter?.category && !filter?.sightType) {
    return { items: photos, relaxed: false }
  }

  const strict = photos.filter((row) => matchPhoto(row, filter, true))
  if (strict.length) return { items: strict, relaxed: false }

  if (opts?.relax === false) {
    return { items: [], relaxed: false }
  }

  if (filter.category) {
    const byCategory = photos.filter((row) => row.category === filter.category)
    if (byCategory.length) return { items: byCategory, relaxed: true }
  }

  if (filter.city) {
    const byCity = photos.filter((row) => galleryPhotoMatchesCity(row, filter.city || ''))
    if (byCity.length) return { items: byCity, relaxed: true }
  }

  return { items: photos, relaxed: true }
}

function matchPhoto(row: GalleryPhoto, filter: GalleryFilter, strictSight: boolean): boolean {
  if (filter.category && row.category !== filter.category) return false
  if (filter.city && !galleryPhotoMatchesCity(row, filter.city)) return false
  if (filter.sightType && row.category === 'sight') {
    if (strictSight && row.sightType && row.sightType !== filter.sightType) return false
  }
  return true
}

/** 여행·항목 텍스트 → 갤러리 도시 slug (국내·중국 공통) */
export function resolveTripGalleryCity(opts: {
  tripDestination?: string
  place?: string
  title?: string
  market?: Market
}): string {
  const market = opts.market === 'kr' ? 'kr' : 'cn'
  for (const text of [opts.tripDestination, opts.place, opts.title]) {
    const slug = citySlugFromPlace(text)
    if (slug) return slug
  }
  const normalized = normalizeCity(opts.tripDestination || opts.place || opts.title || '')
  if (normalized) return normalized
  return market === 'kr' ? 'kr-seoul' : 'dalian'
}

export function buildGalleryFilter(opts?: {
  tripDestination?: string
  place?: string
  itemKind?: ItemKind
  itemTitle?: string
  sightType?: SightType | ''
  market?: Market
}): GalleryFilter | undefined {
  if (!opts?.itemKind || opts.itemKind === 'flight') return undefined
  const category = itemKindToGalleryCategory(opts.itemKind)
  if (!category) return undefined
  const city = resolveTripGalleryCity({
    tripDestination: opts.tripDestination,
    place: opts.place,
    title: opts.itemTitle,
    market: opts.market,
  })
  const filter: GalleryFilter = { category, city }
  if (category === 'sight') {
    const picked = String(opts.sightType || '').trim()
    if (picked) filter.sightType = picked as SightType
    else if (opts.itemTitle?.trim()) filter.sightType = guessSightType(opts.itemTitle) as SightType
  }
  return filter
}

export function photoTaxonomyLabel(photo: GalleryPhoto): string {
  const bits = [galleryCityLabel(photo.city), galleryCategoryLabel(photo.category)]
  if (photo.category === 'sight' && photo.sightType) bits.push(sightTypeLabel(photo.sightType))
  return bits.filter(Boolean).join(' · ')
}

/** 제목이 도시명과 같으면 권역 대표 카드(서울·강원 등) */
export function photoTitleDuplicatesCity(photo: GalleryPhoto): boolean {
  const city = galleryCityLabel(photo.city)
  return Boolean(city && photo.title.trim() === city.trim())
}

/** 카탈로그·관리 카드 — 제목·분류 중복 없이 한 줄 표시용 */
export function photoManageCardDisplay(photo: GalleryPhoto): { title: string | null; taxonomy: string } {
  const taxonomy = photoTaxonomyLabel(photo)
  if (photoTitleDuplicatesCity(photo)) {
    return { title: null, taxonomy }
  }
  return { title: photo.title, taxonomy }
}

export function photoCategoryLabel(photo: GalleryPhoto): string {
  const category = normalizeGalleryCategory(photo.category || 'sight')
  const bits = [galleryCategoryLabel(category)]
  if (category === 'sight') {
    const sight =
      photo.sightType ||
      normalizeSightType(guessSightType(photo.title), category)
    if (sight) bits.push(sightTypeLabel(sight))
  }
  return bits.filter(Boolean).join(' · ')
}
