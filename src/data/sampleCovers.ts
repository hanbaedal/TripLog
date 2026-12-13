import type { GalleryPhoto, Market } from '../types'
import { galleryMediaSrc } from '../lib/galleryResolve'
import { GALLERY_PHOTOS } from './galleryCatalog.js'
import { KR_ATTRACTION_CITIES } from './krAttractionCities.js'
import { KR_GALLERY_CITIES } from './krGalleryCatalog.js'

const BY_PLACE: Record<string, string> = {
  대련: 'dalian',
  다롄: 'dalian',
  연태: 'yantai',
  옌타이: 'yantai',
  청도: 'qingdao',
  칭다오: 'qingdao',
  하얼빈: 'harbin',
  北京: 'beijing',
  북경: 'beijing',
  上海: 'shanghai',
  상하이: 'shanghai',
  广州: 'guangzhou',
  광저우: 'guangzhou',
  深圳: 'shenzhen',
  선전: 'shenzhen',
  심천: 'shenzhen',
  香港: 'hongkong',
  홍콩: 'hongkong',
  长白山: 'baekdusan',
  백두산: 'baekdusan',
  西安: 'xian',
  서안: 'xian',
  시안: 'xian',
  成都: 'chengdu',
  청두: 'chengdu',
  重庆: 'chongqing',
  충칭: 'chongqing',
  중경: 'chongqing',
  太行山: 'taihang',
  태항산: 'taihang',
  黄山: 'huangshan',
  황산: 'huangshan',
  张家界: 'zhangjiajie',
  장가계: 'zhangjiajie',
  云南: 'yunnan',
  운남: 'yunnan',
  贵州: 'guizhou',
  귀주: 'guizhou',
  서울: 'kr-seoul',
  강원: 'kr-gangwon',
  충청: 'kr-chungcheong',
  경기: 'kr-gyeonggi',
  경상: 'kr-gyeongsang',
  전라: 'kr-jeolla',
  제주: 'kr-jeju',
  제주도: 'kr-jeju',
  화북: 'beijing',
  동북: 'harbin',
  화동: 'shanghai',
  산둥: 'qingdao',
  중원: 'taihang',
  서북: 'xian',
  서남: 'chengdu',
  남부: 'hongkong',
  부산: 'kr-gyeongsang',
  경주: 'kr-gyeongsang',
}

const KR_FALLBACK: Record<string, string> = {
  'kr-seoul-day': '/samples/kr-seoul.jpg',
  'kr-seoul': '/samples/kr-seoul.jpg',
  'kr-gangwon': '/samples/kr-gangwon.jpg',
  'kr-chungcheong': '/samples/kr-chungcheong.jpg',
  'kr-gyeonggi': '/samples/kr-gyeonggi.jpg',
  'kr-gyeongsang': '/samples/kr-gyeongsang.jpg',
  'kr-jeolla': '/samples/kr-jeolla.jpg',
  'kr-jeju': '/samples/kr-jeju.jpg',
  ...Object.fromEntries(KR_ATTRACTION_CITIES.map((row) => [row.slug, `/samples/${row.province}.jpg`])),
}

const CATALOG = GALLERY_PHOTOS as GalleryPhoto[]

function sampleHaystack(sample: {
  place?: string
  title?: string
  destination?: string
}): string {
  return `${sample.place || ''} ${sample.destination || ''} ${sample.title || ''}`.trim()
}

export function sampleCoverPhotoId(sample: {
  id?: string
  place?: string
  title?: string
  destination?: string
  market?: Market
}): string {
  const id = (sample.id || '').trim()
  if (id && KR_FALLBACK[id]) return id
  if (id && CATALOG.some((row) => row.id === id)) return id

  const hay = sampleHaystack(sample)
  if (hay) {
    for (const [key, slug] of Object.entries(BY_PLACE)) {
      if (hay.includes(key)) return slug
    }
    for (const row of KR_GALLERY_CITIES) {
      if (hay.includes(row.label) || hay.includes(row.slug)) return row.slug
    }
    const first = (sample.place || sample.destination || sample.title || '').split(/[·,]/)[0].trim()
    if (first && BY_PLACE[first]) return BY_PLACE[first]
  }

  return sample.market === 'kr' ? 'kr-seoul' : 'shanghai'
}

export function sampleCover(
  sample: {
    id?: string
    place?: string
    title?: string
    destination?: string
    market?: Market
  },
  photos?: GalleryPhoto[],
): string {
  const photoId = sampleCoverPhotoId(sample)
  if (photos?.length) {
    const found = photos.find((row) => row.id === photoId)
    if (found?.src) return galleryMediaSrc(found.src)
  }
  if (KR_FALLBACK[photoId]) return galleryMediaSrc(KR_FALLBACK[photoId])
  const catalog = CATALOG.find((row) => row.id === photoId)
  const fallbackId = sample.market === 'kr' ? 'kr-seoul' : 'shanghai'
  return galleryMediaSrc(catalog?.src || CATALOG.find((row) => row.id === fallbackId)?.src || '')
}
