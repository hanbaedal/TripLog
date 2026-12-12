import fs from 'node:fs'
import { GalleryPhoto, Sample } from '../models.js'

const DEFAULT_TITLE = '해수의 여행일지 — triplog.my'
const DEFAULT_DESCRIPTION =
  '해수의 여행일지. 일정·인원·항공·호텔·식사·관광·교통을 한곳에 모으고, 예상비용과 여행 안내서를 자동으로 만듭니다.'

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function requestOrigin(req) {
  const host = req.get('x-forwarded-host') || req.get('host') || 'triplog.my'
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https'
  return `${proto}://${host}`
}

function absoluteUrl(origin, src) {
  const value = String(src || '').trim()
  if (!value || value.startsWith('data:')) return `${origin}/brand/share-cover.png`
  if (/^https?:\/\//i.test(value)) return value
  return `${origin}${value.startsWith('/') ? value : `/${value}`}`
}

function shareablePhotoSrc(photo) {
  const src = String(photo?.src || '').trim()
  const id = String(photo?.photoId || '').trim()
  if (!src) return ''
  if (src.startsWith('data:') || /\/api\/gallery\/[^/?#]+\/media\/?$/i.test(src)) {
    return id ? `/api/gallery/${encodeURIComponent(id)}/media` : ''
  }
  if (/^https?:\/\//i.test(src) || src.startsWith('/samples/') || src.startsWith('/brand/')) return src
  return ''
}

async function coverFromId(photoId) {
  const id = String(photoId || '').trim()
  if (!id) return ''
  const photo = await GalleryPhoto.findOne({ photoId: id }).select('photoId src').lean()
  return shareablePhotoSrc(photo)
}

async function coverSrc(sample) {
  const chosen = await coverFromId(sample.trip?.coverPhotoId || sample.coverPhotoId)
  if (chosen) return chosen
  const ids = []
  for (const item of sample.trip?.items || []) {
    if (item?.photoId) ids.push(String(item.photoId))
  }
  for (const id of ids) {
    const photo = await GalleryPhoto.findOne({ photoId: id }).select('photoId src').lean()
    const src = shareablePhotoSrc(photo)
    if (src) return src
  }
  if (sample.market === 'kr') return '/samples/kr-seoul.jpg'
  return `/samples/${sample.sampleId}.jpg`
}

async function previewFor(req) {
  const origin = requestOrigin(req)
  const sampleId = String(req.query?.fromSample || '').trim()
  const market = req.query?.m === 'kr' ? 'kr' : 'cn'
  const fallback = {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: absoluteUrl(origin, '/brand/share-cover.png'),
    url: `${origin}${req.originalUrl || '/'}`,
  }
  const shareId = String(req.query?.share || '').trim()
  if (!sampleId && shareId) {
    const { Trip } = await import('../models.js')
    const shared = await Trip.findOne({ shareId }).lean()
    if (!shared) return fallback
    const start = shared.startDate || ''
    const end = shared.endDate || ''
    const title = `${shared.title || shared.destination || '여행 일정'} — 해수의 여행일지`
    const description = start && end ? `${start} – ${end}` : shared.destination || ''
    const url = `${origin}/?p=planner&m=${market}&share=${encodeURIComponent(shareId)}`
    return {
      title,
      description: description || DEFAULT_DESCRIPTION,
      image: absoluteUrl(origin, await coverSrc({ sampleId: '', market: shared.market, trip: shared })),
      url,
    }
  }
  if (!sampleId) return fallback
  const sample = await Sample.findOne({ sampleId }).lean()
  if (!sample) return fallback
  const trip = sample.trip || {}
  const start = trip.startDate || ''
  const end = trip.endDate || ''
  const title = `${sample.title || sample.place || '추천 일정'} — 해수의 여행일지`
  const description = start && end ? `${start} – ${end}` : sample.place || sample.destination || ''
  const url = `${origin}/?p=planner&m=${market}&fromSample=${encodeURIComponent(sample.sampleId)}`
  return {
    title,
    description: description || DEFAULT_DESCRIPTION,
    image: absoluteUrl(origin, await coverSrc(sample)),
    url,
  }
}

function metaTags(preview) {
  const title = escapeHtml(preview.title)
  const description = escapeHtml(preview.description)
  const image = escapeHtml(preview.image)
  const url = escapeHtml(preview.url)
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:secure_url" content="${image}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join('\n    ')
}

export async function renderAppHtml(req, indexPath) {
  let html = await fs.promises.readFile(indexPath, 'utf8')
  const preview = await previewFor(req)
  html = html.replace(/<title>[\s\S]*?<\/title>/, '')
  html = html.replace(/<meta\s+name="description"[\s\S]*?\/>/, '')
  html = html.replace('</head>', `    ${metaTags(preview)}\n  </head>`)
  return html
}
