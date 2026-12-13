import { mergeGallery } from '../data/galleryPhotos'
import { invalidateGalleryCache } from './galleryResolve'
import { TRAVEL_INFO_CATALOG } from '../data/travelInfoCatalog.js'
import { TRAVEL_SPOT_CATALOG } from '../data/travelSpotCatalog.js'
import { CN_EXTRA_SPOTS } from '../data/cnExtraSpotCatalog.js'
import { enrichCnSpotBody } from '../data/spotGuideText.js'
import { CN_FAMOUS_INFO, CN_FAMOUS_SPOTS, cnSpotBelongsToPlace } from '../data/cnFamousCatalog.js'
import { KR_TRAVEL_INFO_CATALOG } from '../data/krTravelInfoCatalog.js'
import { spotBelongsToPlace } from '../data/krAttractionCities.js'
import { KR_TRAVEL_SPOT_CATALOG } from '../data/krTravelSpotCatalog.js'
import { spotPhotoAllowed } from '../data/blockedSpotPhotos.js'
import { PHOTO_CREDITS } from '../data/photoCredits.js'
import { KR_SUBWAY_SPOT_CATALOG } from '../data/krSubwayTravelCatalog.js'
import type { BoardPost, GalleryPhoto, Inquiry, Market, TravelInfo, TravelSpot, User } from '../types'
import { isSupervisor } from './auth'
import { galleryPhotoMarket, travelInfoMarket } from './market'
import { api } from './remote'

const GUEST_INQUIRY_KEY = 'triplog.inquiry.guestIds'

function catalogTravel(): TravelInfo[] {
  return [
    ...(TRAVEL_INFO_CATALOG as TravelInfo[]).map((row) => ({ ...row, market: 'cn' as const, catalog: true })),
    ...(CN_FAMOUS_INFO as TravelInfo[]).map((row) => ({ ...row, market: 'cn' as const, catalog: true })),
    ...(KR_TRAVEL_INFO_CATALOG as TravelInfo[]).map((row) => ({ ...row, catalog: true })),
  ]
}

function catalogSpots(cityId: string): TravelSpot[] {
  const cn = [...(CN_FAMOUS_SPOTS as TravelSpot[]), ...(TRAVEL_SPOT_CATALOG as TravelSpot[]), ...(CN_EXTRA_SPOTS as TravelSpot[])]
    .filter((row) => row.cityId === cityId || cnSpotBelongsToPlace(row, cityId))
    .map((row) => ({
      ...row,
      body: enrichCnSpotBody(row.name, row.body, row.tip),
      src: spotPhotoAllowed(row.id) && (!String(row.id).includes('-extra-') || (PHOTO_CREDITS as Record<string, unknown>)[row.id])
        ? row.src || `/samples/spots/${row.id}.jpg`
        : '',
      market: 'cn' as const,
      catalog: true,
    }))
  const kr = (KR_TRAVEL_SPOT_CATALOG as TravelSpot[])
    .filter((row) => spotBelongsToPlace(row, cityId))
    .map((row) => ({
      ...row,
      src: spotPhotoAllowed(row.id) && (!String(row.id).includes('-extra-') || (PHOTO_CREDITS as Record<string, unknown>)[row.id])
        ? row.src || `/samples/spots/${row.id}.jpg`
        : '',
      catalog: true,
    }))
  const subway = (KR_SUBWAY_SPOT_CATALOG as TravelSpot[])
    .filter((row) => row.cityId === cityId)
    .map((row) => ({ ...row, catalog: true }))
  const seen = new Set()
  return [...cn, ...kr, ...subway].filter((row) => {
    const key = String(row.nameZh || row.name || row.id).replace(/\s+/g, '')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function filterTravelInfo(rows: TravelInfo[], market: Market): TravelInfo[] {
  return rows.filter((row) => travelInfoMarket(row) === market)
}

function mergeTravelInfo(remote: TravelInfo[], removedIds: string[] = []): TravelInfo[] {
  const removed = new Set(removedIds)
  const byId = new Map<string, TravelInfo>()
  for (const row of catalogTravel()) {
    if (removed.has(row.id)) continue
    byId.set(row.id, row)
  }
  for (const row of remote) {
    const seed = byId.get(row.id)
    if (seed?.catalog) {
      byId.set(row.id, { ...row, ...seed, spotCount: seed.spotCount ?? row.spotCount })
      continue
    }
    byId.set(row.id, seed ? { ...seed, ...row, spotCount: row.spotCount ?? seed.spotCount } : row)
  }
  return [...byId.values()].sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99))
}

function mergeTravelSpots(cityId: string, remote: TravelSpot[], removedIds: string[] = []): TravelSpot[] {
  const removed = new Set(removedIds)
  const byId = new Map<string, TravelSpot>()
  for (const row of catalogSpots(cityId)) {
    if (removed.has(row.id)) continue
    byId.set(row.id, row)
  }
  for (const row of remote) {
    const seed = byId.get(row.id)
    byId.set(
      row.id,
      seed
        ? {
            ...seed,
            ...row,
            body: seed.catalog ? seed.body : row.body || seed.body,
            tip: seed.catalog ? seed.tip : row.tip || seed.tip,
            src: (seed.src || '').startsWith('/samples/') ? seed.src : row.src || seed.src || '',
            photoId: row.photoId || seed.photoId,
            nameZh: row.nameZh || seed.nameZh,
            cityIds: row.cityIds?.length ? row.cityIds : seed.cityIds,
            adminId: seed.adminId || row.adminId,
            adminIds: seed.adminIds || row.adminIds,
          }
        : row,
    )
  }
  return [...byId.values()].sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99))
}

export function guestInquiryIds(): string[] {
  try {
    const raw = sessionStorage.getItem(GUEST_INQUIRY_KEY)
    const parsed = raw ? (JSON.parse(raw) as string[]) : []
    return Array.isArray(parsed) ? parsed.filter(Boolean) : []
  } catch {
    return []
  }
}

function rememberGuestInquiry(id: string) {
  const next = [...new Set([id, ...guestInquiryIds()])]
  sessionStorage.setItem(GUEST_INQUIRY_KEY, JSON.stringify(next))
}

export async function listGallery(market?: Market): Promise<GalleryPhoto[]> {
  try {
    const data = await api<{ photos: GalleryPhoto[] }>('/gallery')
    const rows = mergeGallery(data.photos || [])
    if (!market) return rows
    return rows.filter((row) => galleryPhotoMarket(row) === market)
  } catch {
    const rows = mergeGallery([])
    if (!market) return rows
    return rows.filter((row) => galleryPhotoMarket(row) === market)
  }
}

export async function saveGalleryPhoto(photo: GalleryPhoto): Promise<GalleryPhoto> {
  const data = await api<{ photo: GalleryPhoto }>(photo.id ? `/gallery/${photo.id}` : '/gallery', {
    method: photo.id ? 'PUT' : 'POST',
    body: JSON.stringify(photo),
  })
  invalidateGalleryCache()
  return data.photo
}

export async function removeGalleryPhoto(id: string): Promise<void> {
  await api(`/gallery/${id}`, { method: 'DELETE' })
  invalidateGalleryCache()
}

export function canEditGallery(photo: GalleryPhoto, user?: User | null): boolean {
  if (!user) return false
  if (photo.catalog) return isSupervisor(user)
  return isSupervisor(user) || photo.ownerId === user.id
}

export async function listBoard(): Promise<BoardPost[]> {
  const data = await api<{ posts: BoardPost[] }>('/board')
  return data.posts || []
}

export async function saveBoardPost(post: Omit<BoardPost, 'id' | 'at' | 'comments'> & { id?: string }): Promise<BoardPost> {
  if (!post.ownerId) throw new Error('로그인이 필요합니다.')
  const data = await api<{ post: BoardPost }>(post.id ? `/board/${post.id}` : '/board', {
    method: post.id ? 'PUT' : 'POST',
    body: JSON.stringify(post),
  })
  return data.post
}

export async function removeBoardPost(id: string): Promise<void> {
  await api(`/board/${id}`, { method: 'DELETE' })
}

export function canEditBoard(post: BoardPost, user?: User | null): boolean {
  if (!user) return false
  return isSupervisor(user) || post.ownerId === user.id
}

export async function saveBoardComment(
  postId: string,
  body: string,
  opts?: { commentId?: string; name?: string; ownerId?: string },
): Promise<BoardPost> {
  const commentId = opts?.commentId
  const data = await api<{ post: BoardPost }>(
    commentId ? `/board/${postId}/comments/${commentId}` : `/board/${postId}/comments`,
    {
      method: commentId ? 'PUT' : 'POST',
      body: JSON.stringify({ body }),
    },
  )
  return data.post
}

export async function removeBoardComment(postId: string, commentId: string): Promise<BoardPost> {
  const data = await api<{ post: BoardPost }>(`/board/${postId}/comments/${commentId}`, { method: 'DELETE' })
  return data.post
}

export async function listInquiries(ids?: string[]): Promise<Inquiry[]> {
  const q = ids?.length ? `?ids=${encodeURIComponent(ids.join(','))}` : ''
  const data = await api<{ inquiries: Inquiry[] }>(`/inquiries${q}`)
  return data.inquiries || []
}

export async function saveInquiry(input: Omit<Inquiry, 'id' | 'at' | 'reply' | 'replyAt'>): Promise<Inquiry> {
  const data = await api<{ inquiry: Inquiry }>('/inquiries', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!input.ownerId) rememberGuestInquiry(data.inquiry.id)
  return data.inquiry
}

export async function updateInquiry(inquiry: Inquiry): Promise<Inquiry> {
  const data = await api<{ inquiry: Inquiry }>(`/inquiries/${inquiry.id}`, {
    method: 'PUT',
    body: JSON.stringify(inquiry),
  })
  return data.inquiry
}

export async function removeInquiry(id: string): Promise<void> {
  await api(`/inquiries/${id}`, { method: 'DELETE' })
}

export async function replyInquiry(id: string, reply: string): Promise<Inquiry> {
  const data = await api<{ inquiry: Inquiry }>(`/inquiries/${id}/reply`, {
    method: 'PATCH',
    body: JSON.stringify({ reply }),
  })
  return data.inquiry
}

export async function listTravelInfo(market?: Market): Promise<TravelInfo[]> {
  try {
    const data = await api<{ items: TravelInfo[]; removedIds?: string[] }>('/travel-info')
    const rows = mergeTravelInfo(data.items || [], data.removedIds || [])
    return market ? filterTravelInfo(rows, market) : rows
  } catch {
    const rows = mergeTravelInfo([], [])
    return market ? filterTravelInfo(rows, market) : rows
  }
}

export async function saveTravelInfo(item: Omit<TravelInfo, 'id' | 'at'> & { id?: string }): Promise<TravelInfo> {
  const data = await api<{ item: TravelInfo }>(item.id ? `/travel-info/${item.id}` : '/travel-info', {
    method: item.id ? 'PUT' : 'POST',
    body: JSON.stringify(item),
  })
  return data.item
}

export async function removeTravelInfo(id: string): Promise<void> {
  await api(`/travel-info/${id}`, { method: 'DELETE' })
}

export function canEditTravelInfo(item: TravelInfo, user?: User | null): boolean {
  if (!user) return false
  if (isSupervisor(user)) return true
  if (item.catalog) return false
  return item.ownerId === user.id
}

export async function listTravelSpots(cityId: string): Promise<TravelSpot[]> {
  try {
    const data = await api<{ spots: TravelSpot[]; removedIds?: string[] }>(`/travel-info/${encodeURIComponent(cityId)}/spots`)
    return mergeTravelSpots(cityId, data.spots || [], data.removedIds || [])
  } catch {
    return mergeTravelSpots(cityId, [], [])
  }
}

export async function saveTravelSpot(
  spot: Omit<TravelSpot, 'id' | 'at'> & { id?: string },
): Promise<TravelSpot> {
  const data = await api<{ spot: TravelSpot }>(
    spot.id ? `/travel-info/spots/${spot.id}` : `/travel-info/${encodeURIComponent(spot.cityId)}/spots`,
    {
      method: spot.id ? 'PUT' : 'POST',
      body: JSON.stringify(spot),
    },
  )
  return data.spot
}

export async function removeTravelSpot(id: string): Promise<void> {
  await api(`/travel-info/spots/${id}`, { method: 'DELETE' })
}

export type SpotEnrichResult = {
  nameZh: string
  addressZh: string
  notices: string[]
}

export async function enrichTravelSpot(body: {
  name: string
  cityId: string
  hint?: string
  translateOnly?: boolean
}): Promise<SpotEnrichResult> {
  return api<SpotEnrichResult>('/travel-info/spots/enrich', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function enrichTravelSpotCatalog(cityId?: string): Promise<{
  updated: number
  total: number
  errors: { id: string; message: string }[]
}> {
  return api('/travel-info/spots/enrich-catalog', {
    method: 'POST',
    body: JSON.stringify(cityId ? { cityId } : {}),
  })
}

export function canEditTravelSpot(spot: TravelSpot, user?: User | null): boolean {
  if (!user) return false
  if (isSupervisor(user)) return true
  if (spot.catalog) return false
  return spot.ownerId === user.id
}

export async function findTravelInfo(id: string): Promise<TravelInfo | undefined> {
  const rows = await listTravelInfo()
  return rows.find((row) => row.id === id)
}

export { GALLERY_PHOTOS } from '../data/galleryPhotos'
