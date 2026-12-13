import type { GalleryCategory, GalleryPhoto, SightType } from '../types'
import { FOOD_PHOTOS, GALLERY_PHOTOS, cityGalleryId } from './galleryCatalog.js'
import { KR_GALLERY_PHOTOS, KR_RETIRED_GALLERY_IDS } from './krGalleryCatalog.js'
import { KR_SPOT_GALLERY_PHOTOS } from './krSpotGalleryCatalog.js'
import { KR_SUBWAY_GALLERY_PHOTOS } from './krSubwayGalleryCatalog.js'
import { CN_FAMOUS_GALLERY_PHOTOS } from './cnFamousCatalog.js'
import { CN_CITY_SPOT_GALLERY_PHOTOS } from './cnCitySpotGallery.js'
import { SAMPLE_MEAL_PHOTOS } from './sampleMealPhotos.js'
import { KR_EXTRA_SPOTS } from './krExtraSpotCatalog.js'
import { CN_EXTRA_SPOTS } from './cnExtraSpotCatalog.js'
import { krAttractionCity } from './krAttractionCities.js'
import { spotPhotoAllowed } from './blockedSpotPhotos.js'
import { PHOTO_CREDITS as photoCredits } from './photoCredits.js'
import { guessSightType, normalizeGalleryCategory, normalizeSightType } from './galleryTaxonomy.js'

export type { GalleryPhoto }

export { GALLERY_PHOTOS, FOOD_PHOTOS, cityGalleryId }

const CATALOG_PHOTOS: GalleryPhoto[] = [
  ...(GALLERY_PHOTOS as GalleryPhoto[]).map((row) => ({ ...row, market: 'cn' as const })),
  ...(FOOD_PHOTOS as GalleryPhoto[]).map((row) => ({ ...row, market: 'cn' as const })),
  ...(KR_GALLERY_PHOTOS as GalleryPhoto[]),
  ...(KR_SPOT_GALLERY_PHOTOS as GalleryPhoto[]),
  ...(KR_SUBWAY_GALLERY_PHOTOS as GalleryPhoto[]),
  ...(CN_FAMOUS_GALLERY_PHOTOS as GalleryPhoto[]),
  ...(CN_CITY_SPOT_GALLERY_PHOTOS as GalleryPhoto[]),
  ...(SAMPLE_MEAL_PHOTOS as GalleryPhoto[]),
  ...KR_EXTRA_SPOTS.map((spot) => {
    const city = krAttractionCity(spot.city)
    return {
      id: spot.id,
      title: spot.name,
      src: photoCredits[spot.id as keyof typeof photoCredits] ? `/samples/spots/${spot.id}.jpg` : '',
      catalog: true,
      city: city?.slug || 'kr-seoul',
      cities: city ? [city.slug] : [],
      category: 'sight' as const,
      sightType: 'town' as const,
      market: 'kr' as const,
    }
  }),
  ...CN_EXTRA_SPOTS.map((spot) => ({
    id: spot.id,
    title: spot.name,
    src: photoCredits[spot.id as keyof typeof photoCredits] ? `/samples/spots/${spot.id}.jpg` : '',
    catalog: true,
    city: String(spot.cityId || '').replace(/^info-/, ''),
    category: 'sight' as const,
    sightType: 'town' as const,
    market: 'cn' as const,
  })),
]

const CATALOG_BY_ID = new Map<string, GalleryPhoto>(CATALOG_PHOTOS.map((row) => [row.id, row]))
const RETIRED_GALLERY_IDS = new Set(KR_RETIRED_GALLERY_IDS)

export function hasDisplayableGallerySrc(photo: Pick<GalleryPhoto, 'src'>): boolean {
  return Boolean((photo.src || '').trim())
}

function resolveGallerySrc(photo: GalleryPhoto, seed?: GalleryPhoto): string {
  if (!spotPhotoAllowed(photo.id) || (seed && !spotPhotoAllowed(seed.id))) return ''
  const fromServer = (photo.src || '').trim()
  const fromSeed = (seed?.src || '').trim()
  const catalog = Boolean(photo.catalog ?? seed?.catalog)
  // DB 시드가 예전 외부 URL일 때 로컬 /samples/ 카탈로그를 우선
  if (catalog && fromSeed.startsWith('/samples/')) {
    if (!fromServer || /^https?:/i.test(fromServer)) return fromSeed
  }
  return fromServer || fromSeed
}

function enrichGalleryPhoto(photo: GalleryPhoto): GalleryPhoto {
  const seed = CATALOG_BY_ID.get(photo.id)
  const category = normalizeGalleryCategory(photo.category || seed?.category || 'sight') as GalleryCategory
  const city = (seed?.catalog ? seed.city : '') || photo.city || seed?.city || 'dalian'
  const cities = seed?.cities?.length ? seed.cities : photo.cities
  const guessedSight =
    photo.sightType ||
    seed?.sightType ||
    (category === 'sight' ? guessSightType(photo.title || seed?.title || '') : '')
  const sightType = normalizeSightType(guessedSight, category) as SightType | undefined

  const src = resolveGallerySrc(photo, seed)
  // 카탈로그 /samples·외부 URL이 있으면 깨진 업로드 표시를 덮어쓰지 않음
  const mediaMissing = src.startsWith('/samples/') || /^(https?:|data:)/i.test(src)
    ? false
    : Boolean(photo.mediaMissing)

  return {
    ...seed,
    ...photo,
    city,
    cities,
    category,
    sightType: sightType || undefined,
    src,
    mediaMissing,
    title: photo.title || seed?.title || photo.id,
    catalog: Boolean(photo.catalog ?? seed?.catalog),
  }
}

export function galleryPhotoById(id?: string | null): GalleryPhoto | undefined {
  if (!id) return undefined
  return CATALOG_BY_ID.get(id)
}

export function mergeGallery(userPhotos: GalleryPhoto[]): GalleryPhoto[] {
  const byId = new Map<string, GalleryPhoto>()
  // 서버에 목록이 있으면 서버가 기준(삭제된 카탈로그를 시드가 다시 붙이지 않음)
  if (userPhotos.length) {
    for (const row of userPhotos) {
      if (RETIRED_GALLERY_IDS.has(row.id)) continue
      const enriched = enrichGalleryPhoto(row)
      if (!hasDisplayableGallerySrc(enriched) && !enriched.mediaMissing) continue
      const seed = CATALOG_BY_ID.get(enriched.id)
      byId.set(enriched.id, seed ? { ...seed, ...enriched, src: enriched.src, city: enriched.city, cities: enriched.cities, title: seed.title || enriched.title } : enriched)
    }
    return [...byId.values()]
  }
  for (const row of CATALOG_PHOTOS) {
    if (hasDisplayableGallerySrc(row)) byId.set(row.id, enrichGalleryPhoto(row))
  }
  return [...byId.values()]
}
