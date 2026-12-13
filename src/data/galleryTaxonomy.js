import { KR_GALLERY_CITIES } from './krGalleryCatalog.js'
import { CN_GALLERY_CITIES } from './cnFamousCatalog.js'

export const GALLERY_CITIES = [
  { slug: 'dalian', label: '대련', labelZh: '大连' },
  { slug: 'yantai', label: '연태', labelZh: '烟台' },
  { slug: 'qingdao', label: '청도', labelZh: '青岛' },
  { slug: 'harbin', label: '하얼빈', labelZh: '哈尔滨' },
  { slug: 'beijing', label: '베이징', labelZh: '北京' },
  { slug: 'shanghai', label: '상하이', labelZh: '上海' },
  { slug: 'guangzhou', label: '광저우', labelZh: '广州' },
  { slug: 'shenzhen', label: '선전', labelZh: '深圳' },
  { slug: 'hongkong', label: '홍콩', labelZh: '香港' },
  { slug: 'baekdusan', label: '백두산', labelZh: '长白山' },
  { slug: 'xian', label: '시안', labelZh: '西安' },
  { slug: 'chengdu', label: '청두', labelZh: '成都' },
  { slug: 'chongqing', label: '충칭', labelZh: '重庆' },
  { slug: 'taihang', label: '태항산', labelZh: '太行山' },
  { slug: 'huangshan', label: '황산', labelZh: '黄山' },
  { slug: 'zhangjiajie', label: '장가계', labelZh: '张家界' },
  { slug: 'yunnan', label: '운남', labelZh: '云南' },
  { slug: 'guizhou', label: '귀주', labelZh: '贵州' },
  ...CN_GALLERY_CITIES,
]

export const GALLERY_CATEGORIES = [
  { slug: 'sight', label: '관광', labelZh: '观光' },
  { slug: 'meal', label: '음식', labelZh: '美食' },
  { slug: 'hotel', label: '호텔', labelZh: '酒店' },
  { slug: 'transport', label: '교통', labelZh: '交通' },
  { slug: 'flight', label: '항공', labelZh: '航空' },
]

export const SIGHT_TYPES = [
  { slug: 'mountain', label: '산·협곡', labelZh: '山·峡谷' },
  { slug: 'lake', label: '호수·강', labelZh: '湖泊·河流' },
  { slug: 'beach', label: '해변·해안', labelZh: '海滨·海岸' },
  { slug: 'palace', label: '궁궐·유적', labelZh: '宫殿·遗迹' },
  { slug: 'temple', label: '사찰·종교', labelZh: '寺庙·宗教' },
  { slug: 'town', label: '거리·마을', labelZh: '街道·村镇' },
  { slug: 'park', label: '공원·테마', labelZh: '公园·主题' },
]

export const KR_FOOD_TYPES = [
  { slug: 'bibimbap', label: '비빔밥' },
  { slug: 'bulgogi', label: '불고기' },
  { slug: 'galbi', label: '갈비' },
  { slug: 'samgyeopsal', label: '삼겹살' },
  { slug: 'kimchi', label: '김치' },
  { slug: 'tteokbokki', label: '떡볶이' },
  { slug: 'naengmyeon', label: '냉면' },
  { slug: 'jjajangmyeon', label: '짜장면' },
  { slug: 'bossam', label: '보쌈' },
  { slug: 'hanjeongsik', label: '한정식' },
]

export const FOOD_TYPES = [
  { slug: 'beijingkaoya', label: '베이징 오리구이', labelZh: '北京烤鸭' },
  { slug: 'mapodoufu', label: '마파두부', labelZh: '麻婆豆腐' },
  { slug: 'gongbaojiding', label: '궁보계정', labelZh: '宫保鸡丁' },
  { slug: 'tangculiji', label: '탕추리지', labelZh: '糖醋里脊' },
  { slug: 'huoguo', label: '훠궈', labelZh: '火锅' },
  { slug: 'jiaozi', label: '교자', labelZh: '饺子' },
  { slug: 'xiaolongbao', label: '샤오롱바오', labelZh: '小笼包' },
  { slug: 'chaofan', label: '볶음밥', labelZh: '炒饭' },
  { slug: 'chunjuan', label: '춘권', labelZh: '春卷' },
  { slug: 'lamian', label: '라면', labelZh: '拉面' },
]

const CITY_BY_LABEL = Object.fromEntries(
  [...GALLERY_CITIES, ...KR_GALLERY_CITIES].flatMap((row) => {
    const pairs = [[row.label, row.slug]]
    if (row.labelZh) pairs.push([row.labelZh, row.slug])
    return pairs
  }),
)
const CITY_LEGACY = {
  북경: 'beijing',
  베이징: 'beijing',
  상하이: 'shanghai',
  광저우: 'guangzhou',
  선전: 'shenzhen',
  심천: 'shenzhen',
  다롄: 'dalian',
  옌타이: 'yantai',
  칭다오: 'qingdao',
  홍콩: 'hongkong',
  백두산: 'baekdusan',
  서안: 'xian',
  시안: 'xian',
  청두: 'chengdu',
  충칭: 'chongqing',
  중경: 'chongqing',
  태항산: 'taihang',
  황산: 'huangshan',
  장가계: 'zhangjiajie',
  운남: 'yunnan',
  귀주: 'guizhou',
  서울: 'kr-seoul',
  강원: 'kr-gangwon',
  충청: 'kr-chungcheong',
  경기: 'kr-gyeonggi',
  경상: 'kr-gyeongsang',
  전라: 'kr-jeolla',
  제주: 'kr-jeju',
  부산: 'kr-busan',
  경주: 'kr-gyeongju',
  전주: 'kr-jeonju',
}

export function citySlugFromPlace(place) {
  const raw = String(place || '').trim()
  if (!raw) return ''
  const bits = [
    raw.split(/[·,/]/)[0].trim(),
    raw.split(/\s+/)[0].trim(),
    raw,
  ]
  const seen = new Set()
  for (const bit of bits) {
    if (!bit || seen.has(bit)) continue
    seen.add(bit)
    if (CITY_BY_LABEL[bit]) return CITY_BY_LABEL[bit]
    const cityHit = [...GALLERY_CITIES, ...KR_GALLERY_CITIES]
      .filter((row) => bit.includes(row.label))
      .sort((a, b) => b.label.length - a.label.length)[0]
    if (cityHit) return cityHit.slug
    if (CITY_LEGACY[bit]) return CITY_LEGACY[bit]
    if (GALLERY_CITIES.some((row) => row.slug === bit)) return bit
    if (KR_GALLERY_CITIES.some((row) => row.slug === bit)) return bit
  }
  return ''
}

export function guessSightType(name) {
  const n = String(name || '')
  if (/山|岭|峰|峡|谷|崖|mount|peak|canyon|cliff/i.test(n) || /산$|봉$|협곡|대협곡|계곡|절벽|봉우리/.test(n)) {
    return 'mountain'
  }
  if (/湖|池|江|河|溪|泉|호$|천지|강$|하구|수원|瀑布|폭포|瀑/.test(n)) return 'lake'
  if (/海|湾|滩|岛|港|滨|岸|해변|해안|항$|만$|조$|공항|스노|해수|항구|부두|해변/.test(n)) return 'beach'
  if (
    /宫|城|墙|楼|塔|殿|陵|墓|坊|里|古城|遗址|故|gate|fort|wall/i.test(n) ||
    /궁|성$|성벽|병마|유적|고성|탑$|문$|릉$|기념탑|광장$|왕$|天安|금성|자금|만리|이화|병마용|성곽/.test(n)
  ) {
    return 'palace'
  }
  if (/寺|庙|观|祠|堂|教|church|cathedral|mosque|shrine/i.test(n) || /사$|사원|묘$|종$|성당|교회|탑$/.test(n)) {
    return 'temple'
  }
  if (/公园|乐园|园$|基地|博物|美术|gallery|798|街|巷|里|村|镇|古城|市场|시장|거리|마을|구$|조계|외탄|후퉁|박물|미술|테마|동물|판다/.test(n)) {
    return 'park'
  }
  if (/walk|산책|광장|해변공원|거리|번화|쇼핑|야시|night/i.test(n)) return 'town'
  return 'town'
}

export function foodTypeLabel(slug, market = 'cn') {
  const list = market === 'kr' ? KR_FOOD_TYPES : FOOD_TYPES
  return list.find((row) => row.slug === slug)?.label || slug || ''
}

const DYNAMIC_CITY_LABELS = new Map()
const DYNAMIC_CATEGORY_LABELS = new Map()

/** DB에서 불러온 커스텀 도시·분류 라벨을 런타임 조회표에 등록 */
export function registerDynamicTaxonomy(bundle) {
  for (const row of bundle?.cities || []) {
    if (row?.slug && row?.label) DYNAMIC_CITY_LABELS.set(row.slug, row.label)
  }
  for (const row of bundle?.categories || []) {
    if (row?.slug && row?.label) DYNAMIC_CATEGORY_LABELS.set(row.slug, row.label)
  }
}

export function galleryCategoryLabel(slug) {
  return (
    DYNAMIC_CATEGORY_LABELS.get(slug) ||
    GALLERY_CATEGORIES.find((row) => row.slug === slug)?.label ||
    slug ||
    ''
  )
}

export function galleryCityLabel(slug) {
  return (
    DYNAMIC_CITY_LABELS.get(slug) ||
    GALLERY_CITIES.find((row) => row.slug === slug)?.label ||
    KR_GALLERY_CITIES.find((row) => row.slug === slug)?.label ||
    slug ||
    ''
  )
}

export function galleryCityLabelZh(slug) {
  return GALLERY_CITIES.find((row) => row.slug === slug)?.labelZh || ''
}

export function sightTypeLabel(slug) {
  return SIGHT_TYPES.find((row) => row.slug === slug)?.label || slug || ''
}

export function normalizeGalleryCategory(value) {
  const slug = String(value || '').trim().toLowerCase()
  if (!slug || slug === 'other') return 'sight'
  if (GALLERY_CATEGORIES.some((row) => row.slug === slug)) return slug
  if (/^[a-z0-9][a-z0-9_-]*$/.test(slug)) return slug
  return 'sight'
}

export function normalizeCity(value) {
  const raw = String(value || '').trim()
  const slug = raw.toLowerCase()
  if (!slug || slug === 'other') return GALLERY_CITIES[0]?.slug || 'dalian'
  if (GALLERY_CITIES.some((row) => row.slug === slug)) return slug
  if (KR_GALLERY_CITIES.some((row) => row.slug === slug)) return slug
  if (slug.startsWith('kr-')) return slug
  const mapped = citySlugFromPlace(raw)
  if (mapped) return mapped
  if (/^[a-z0-9][a-z0-9_-]*$/.test(slug)) return slug
  return raw
}

export function normalizeSightType(value, category) {
  if (normalizeGalleryCategory(category) !== 'sight') return ''
  const slug = String(value || '').trim()
  if (SIGHT_TYPES.some((row) => row.slug === slug)) return slug
  return 'town'
}

export function normalizeFoodType(value, market = 'cn') {
  const slug = String(value || '').trim().toLowerCase()
  const list = market === 'kr' ? KR_FOOD_TYPES : FOOD_TYPES
  if (list.some((row) => row.slug === slug)) return slug
  return list[0]?.slug || (market === 'kr' ? 'bibimbap' : 'beijingkaoya')
}
