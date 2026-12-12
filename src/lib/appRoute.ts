import type { Market } from '../types'
import type { AppView } from './siteNav'

export const APP_VIEWS: AppView[] = [
  'home',
  'samples',
  'trips',
  'planner',
  'guide',
  'info',
  'infoPlace',
  'subway',
  'gallery',
  'catalog',
  'galleryWrite',
  'board',
  'inquiry',
  'manual',
  'sitemap',
  'profile',
  'taxonomyCity',
  'taxonomyCategory',
  'taxonomySightType',
  'taxonomyFoodType',
  'usersAdmin',
  'visitStats',
]

export type AppRoute = {
  view: AppView
  market?: Market
  tripId?: string
  guideTripId?: string
  placeId?: string
  photoId?: string
  galleryEditId?: string
  sampleEditId?: string
  previewSampleId?: string
  shareId?: string
}

function isAppView(value: string): value is AppView {
  return (APP_VIEWS as string[]).includes(value)
}

export function readAppRoute(search = window.location.search): AppRoute | null {
  const params = new URLSearchParams(search)
  const view = params.get('p')
  if (!view || !isAppView(view)) return null
  const market = params.get('m')
  return {
    view,
    market: market === 'kr' || market === 'cn' ? market : undefined,
    tripId: params.get('t') || undefined,
    guideTripId: params.get('g') || undefined,
    placeId: params.get('place') || undefined,
    photoId: params.get('photo') || undefined,
    galleryEditId: params.get('edit') || undefined,
    sampleEditId: params.get('sample') || undefined,
    previewSampleId: params.get('fromSample') || undefined,
    shareId: params.get('share') || undefined,
  }
}

export type AppRouteInput = {
  view: AppView
  market: Market
  tripId?: string | null
  guideTripId?: string | null
  placeId?: string | null
  photoId?: string | null
  galleryEditId?: string | null
  sampleEditId?: string | null
  previewSampleId?: string | null
  shareId?: string | null
}

export function buildAppRouteQuery(input: AppRouteInput): string {
  const params = new URLSearchParams()
  params.set('p', input.view)
  params.set('m', input.market)

  if (input.view === 'planner' || input.view === 'guide') {
    if (input.tripId) params.set('t', input.tripId)
  }
  if (input.view === 'guide' && input.guideTripId) params.set('g', input.guideTripId)
  if (input.view === 'infoPlace' && input.placeId) params.set('place', input.placeId)
  if ((input.view === 'gallery' || input.view === 'catalog') && input.photoId) {
    params.set('photo', input.photoId)
  }
  if ((input.view === 'galleryWrite' || input.view === 'catalog') && input.galleryEditId) {
    params.set('edit', input.galleryEditId)
  }
  if (input.view === 'planner') {
    if (input.sampleEditId) params.set('sample', input.sampleEditId)
    if (input.previewSampleId) params.set('fromSample', input.previewSampleId)
    if (input.shareId) params.set('share', input.shareId)
  }

  return params.toString()
}

export function appRouteUrl(input: AppRouteInput): string {
  const qs = buildAppRouteQuery(input)
  return `${window.location.pathname}?${qs}`
}

export function stripOauthParams(search = window.location.search): string {
  const params = new URLSearchParams(search)
  params.delete('token')
  params.delete('oauth_error')
  params.delete('oauth_detail')
  const qs = params.toString()
  return qs ? `${window.location.pathname}?${qs}` : window.location.pathname
}