import { KR_ADMIN_REGIONS, KR_ATTRACTION_CITIES, KR_PROVINCE_INFO } from '../data/krAttractionCities.js'
import type { GalleryPhoto } from '../types'

const PROVINCE_SLUGS = new Set([
  ...KR_PROVINCE_INFO.map((row) => row.slug),
  ...KR_ADMIN_REGIONS.map((row) => row.slug),
])
const CITY_PROVINCE = new Map(KR_ATTRACTION_CITIES.map((row) => [row.slug, row.province]))
const CITY_LEGACY = new Map(KR_ATTRACTION_CITIES.map((row) => [row.slug, row.legacyProvince || row.province]))

export function galleryPhotoCitySlugs(photo: Pick<GalleryPhoto, 'city' | 'cities'>): string[] {
  const listed = (photo.cities || []).map((slug) => String(slug || '').trim()).filter(Boolean)
  if (listed.length) return [...new Set(listed)]
  const city = String(photo.city || '').trim()
  return city ? [city] : []
}

export function galleryPhotoMatchesCity(photo: Pick<GalleryPhoto, 'city' | 'cities'>, slug: string): boolean {
  const wanted = String(slug || '').trim()
  if (!wanted) return true
  const cities = galleryPhotoCitySlugs(photo)
  if (cities.includes(wanted)) return true
  if (!PROVINCE_SLUGS.has(wanted) || wanted === 'kr-seoul') return false
  return cities.some((city) => CITY_PROVINCE.get(city) === wanted || CITY_LEGACY.get(city) === wanted || city === wanted)
}
