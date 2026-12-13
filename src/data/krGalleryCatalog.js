import { KR_ATTRACTION_CITIES } from './krAttractionCities.js'

/** 국내 갤러리 — /public/samples 자체 호스팅 (중국 갤러리와 동일 방식) */

function sampleSrc(id) {
  return `/samples/${id}.jpg`
}

export const KR_GALLERY_PHOTOS = [
  { id: 'kr-seoul', title: '서울', src: sampleSrc('kr-seoul'), catalog: true, city: 'kr-seoul', category: 'sight', sightType: 'palace', market: 'kr' },
  { id: 'kr-gangwon', title: '강원', src: sampleSrc('kr-gangwon'), catalog: true, city: 'kr-gangwon', category: 'sight', sightType: 'mountain', market: 'kr' },
  { id: 'kr-chungcheong', title: '충청', src: sampleSrc('kr-chungcheong'), catalog: true, city: 'kr-chungcheong', category: 'sight', sightType: 'palace', market: 'kr' },
  { id: 'kr-gyeonggi', title: '경기', src: sampleSrc('kr-gyeonggi'), catalog: true, city: 'kr-gyeonggi', category: 'sight', sightType: 'palace', market: 'kr' },
  { id: 'kr-gyeongsang', title: '경상', src: sampleSrc('kr-gyeongsang'), catalog: true, city: 'kr-gyeongsang', category: 'sight', sightType: 'temple', market: 'kr' },
  { id: 'kr-jeolla', title: '전라', src: sampleSrc('kr-jeolla'), catalog: true, city: 'kr-jeolla', category: 'sight', sightType: 'town', market: 'kr' },
  { id: 'kr-jeju', title: '제주', src: sampleSrc('kr-jeju'), catalog: true, city: 'kr-jeju', category: 'sight', sightType: 'mountain', market: 'kr' },
  { id: 'kr-subway', title: '전철타고', src: sampleSrc('kr-subway'), catalog: true, city: 'kr-seoul', category: 'sight', sightType: 'town', market: 'kr' },
]

/** 권역에 묶여 있던 예전 대표 사진. 관광지 사진과 도시가 겹쳐 갤러리에서 뺀다. */
export const KR_RETIRED_GALLERY_IDS = [
  'kr-nami',
  'kr-seorak',
  'kr-danyang',
  'kr-gongju',
  'kr-heiri',
  'kr-suwon',
  'kr-gyeongju',
  'kr-haeundae',
  'kr-jeonju',
  'kr-suncheon',
  'kr-yeosu',
  'kr-udo',
  'kr-hallasan',
]

export const KR_GALLERY_CITIES = [
  { slug: 'kr-seoul', label: '서울' },
  { slug: 'kr-gangwon', label: '강원' },
  { slug: 'kr-chungcheong', label: '충청' },
  { slug: 'kr-gyeonggi', label: '경기' },
  { slug: 'kr-gyeongsang', label: '경상' },
  { slug: 'kr-jeolla', label: '전라' },
  { slug: 'kr-jeju', label: '제주' },
  ...KR_ATTRACTION_CITIES.map((row) => ({ slug: row.slug, label: row.label })),
]
