import type { GalleryCategory, GalleryPhoto, SightType, User } from '../types'
import { GALLERY_PHOTOS } from '../data/galleryCatalog.js'
import { galleryPhotoById, hasDisplayableGallerySrc, mergeGallery } from '../data/galleryPhotos'
import { compressImage } from './imageFile'
import { apiUrl } from './remote'
import type { GalleryFilter } from './galleryFilter'
import { buildGalleryFilter, filterGalleryPhotos, photoTaxonomyLabel } from './galleryFilter'
import { galleryPhotoMarket, type Market } from './market'

let cache: GalleryPhoto[] | null = null

export function galleryMediaSrc(src: string | undefined | null): string {
  const value = (src || '').trim()
  if (!value) return ''
  if (/^(data:|https?:)/i.test(value)) return value
  return apiUrl(value)
}

export function invalidateGalleryCache() {
  cache = null
}

export async function loadGalleryPhotos(): Promise<GalleryPhoto[]> {
  if (!cache) {
    try {
      const { listGallery } = await import('./community')
      cache = await listGallery()
    } catch {
      // API 실패 시에도 로컬 카탈로그는 선택할 수 있게 유지
      cache = mergeGallery([])
    }
  }
  return cache
}

export function resolvePhotoSrc(
  photoId: string | undefined | null,
  photos: GalleryPhoto[] = GALLERY_PHOTOS as GalleryPhoto[],
  legacySrc?: string,
): string {
  const id = (photoId || '').trim()
  if (id) {
    const found = photos.find((row) => row.id === id)
    if (found?.src) return galleryMediaSrc(found.src)
    const catalog = galleryPhotoById(id) || (GALLERY_PHOTOS as GalleryPhoto[]).find((row) => row.id === id)
    if (catalog) return catalog.src ? galleryMediaSrc(catalog.src) : ''
    const legacy = legacySrc?.trim() || ''
    if (legacy) return galleryMediaSrc(legacy)
    return apiUrl(`/api/gallery/${encodeURIComponent(id)}/media`)
  }
  return galleryMediaSrc(legacySrc?.trim() || '')
}

export function pickableGalleryPhotos(
  photos: GalleryPhoto[],
  user?: User | null,
  scope: 'default' | 'mine' | 'all' = 'default',
): GalleryPhoto[] {
  // src가 있으면 선택 가능 (mediaMissing은 썸네일만 빈 칸 처리)
  const visible = photos.filter((row) => hasDisplayableGallerySrc(row))
  if (scope === 'all') return visible
  if (scope === 'mine' && user) return visible.filter((row) => !row.catalog && row.ownerId === user.id)
  if (!user) return visible.filter((row) => row.catalog)
  return visible.filter((row) => row.catalog || row.ownerId === user.id)
}

export type GalleryUploadMeta = {
  city: string
  category: GalleryCategory
  sightType?: SightType | ''
}

export async function uploadGalleryImage(
  file: File,
  user: User,
  title?: string,
  meta?: GalleryUploadMeta,
): Promise<GalleryPhoto> {
  const { saveGalleryPhoto } = await import('./community')
  if (!meta?.city || !meta?.category) {
    throw new Error('사진을 올리기 전에 도시와 분류를 선택해 주세요.')
  }
  const src = await compressImage(file)
  const saved = await saveGalleryPhoto({
    id: '',
    title: title?.trim() || file.name.replace(/\.[^.]+$/, '') || '내 사진',
    src,
    city: meta.city,
    category: meta.category,
    sightType: meta.category === 'sight' ? meta.sightType || 'town' : undefined,
    ownerId: user.id,
    ownerName: user.name,
  })
  invalidateGalleryCache()
  return saved
}

export function filteredPickablePhotos(
  photos: GalleryPhoto[],
  user: User | null | undefined,
  scope: 'default' | 'mine' | 'all',
  filter?: GalleryFilter,
  market?: Market,
  opts?: { relax?: boolean },
): { items: GalleryPhoto[]; relaxed: boolean } {
  let base = pickableGalleryPhotos(photos, user, scope)
  if (market === 'kr' || market === 'cn') {
    base = base.filter((row) => galleryPhotoMarket(row) === market)
  }
  return filterGalleryPhotos(base, filter, opts)
}

export type { GalleryFilter }

export { buildGalleryFilter, photoTaxonomyLabel }
