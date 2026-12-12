/** 한국관광100선(2025·2026) 권역별 — 문화체육관광부·한국관광공사 */

import { KR_ATTRACTION_CITIES, krCityInfoId } from './krAttractionCities.js'
import { KR_GALLERY_PHOTOS } from './krGalleryCatalog.js'
import { KR_TRAVEL_SPOT_CATALOG } from './krTravelSpotCatalog.js'

function gallerySrc(photoId) {
  return KR_GALLERY_PHOTOS.find((row) => row.id === photoId)?.src || ''
}

export const KR_TRAVEL_INFO_CATALOG = [
  {
    id: 'info-kr-seoul',
    market: 'kr',
    place: '서울',
    title: '서울',
    body: '한국관광100선 19곳. 경복궁·북촌·N서울타워·한강공원(통합) 등 도심 명소. 지하철·버스 중심 당일·1박 코스에 적합합니다.',
    photoId: 'kr-seoul',
    src: gallerySrc('kr-seoul'),
    catalog: true,
    sort: 0,
    spotCount: 19,
  },
  {
    id: 'info-kr-gangwon',
    market: 'kr',
    place: '강원',
    title: '강원권',
    body: '한국관광100선 14곳. 설악산·남이섬·속초 바다와 산간 드라이브가 어우러진 권역입니다. 자차·렌터카 이동을 권장합니다.',
    photoId: 'kr-gangwon',
    src: gallerySrc('kr-gangwon'),
    catalog: true,
    sort: 1,
    spotCount: 14,
  },
  {
    id: 'info-kr-chungcheong',
    market: 'kr',
    place: '충청',
    title: '충청권',
    body: '한국관광100선 20곳(대전·세종·충북·충남). 도담삼봉·청남대·공주·부여 등 역사와 호수 여행이 중심입니다.',
    photoId: 'kr-chungcheong',
    src: gallerySrc('kr-chungcheong'),
    catalog: true,
    sort: 2,
    spotCount: 20,
  },
  {
    id: 'info-kr-gyeonggi',
    market: 'kr',
    place: '경기',
    title: '경기권',
    body: '한국관광100선 경기 15곳. 두물머리·아침고요·헤이리·수원화성 등 수도권 외곽 자연·예술·역사 코스입니다.',
    photoId: 'kr-gyeonggi',
    src: gallerySrc('kr-gyeonggi'),
    catalog: true,
    sort: 3,
    spotCount: 15,
  },
  {
    id: 'info-kr-gyeongsang',
    market: 'kr',
    place: '경상',
    title: '경상권',
    body: '한국관광100선 43곳(부산·대구·울산·경북·경남). 경주 불국사, 부산 해운대, 스페이스워크 등 고도와 바다가 함께합니다.',
    photoId: 'kr-gyeongsang',
    src: gallerySrc('kr-gyeongsang'),
    catalog: true,
    sort: 4,
    spotCount: 43,
  },
  {
    id: 'info-kr-jeolla',
    market: 'kr',
    place: '전라',
    title: '전라권',
    body: '한국관광100선 25곳(광주·전북·전남). 전주 한옥마을, 순천만, 여수 밤바다 등 미식과 생태가 풍부합니다.',
    photoId: 'kr-jeolla',
    src: gallerySrc('kr-jeolla'),
    catalog: true,
    sort: 5,
    spotCount: 25,
  },
  {
    id: 'info-kr-jeju',
    market: 'kr',
    place: '제주',
    title: '제주권',
    body: '한국관광100선 6곳. 성산일출봉·우도·비자림·한라산·올레길. 항공+렌터카로 동서부를 알차게 도는 일정에 적합합니다.',
    photoId: 'kr-jeju',
    src: gallerySrc('kr-jeju'),
    catalog: true,
    sort: 6,
    spotCount: 6,
  },
]

function cityCover(slug) {
  const spot = KR_TRAVEL_SPOT_CATALOG.find((row) => row.cityIds?.includes(krCityInfoId(slug)) || row.cityId === krCityInfoId(slug))
  return {
    photoId: spot?.photoId || spot?.id || slug,
    src: spot?.id ? `/samples/spots/${spot.id}.jpg` : gallerySrc(slug),
  }
}

export const KR_CITY_TRAVEL_INFO = KR_ATTRACTION_CITIES.map((city, index) => {
  const names = KR_TRAVEL_SPOT_CATALOG.filter((row) => row.cityIds?.includes(krCityInfoId(city.slug))).map((row) => row.name)
  const cover = cityCover(city.slug)
  return {
    id: krCityInfoId(city.slug),
    market: 'kr',
    place: city.provinceLabel,
    title: city.label,
    body: `${city.provinceLabel} ${city.label} 관광지입니다. ${names.slice(0, 3).join(' · ')}`,
    photoId: cover.photoId,
    src: cover.src,
    catalog: true,
    sort: 20 + index,
    spotCount: names.length,
  }
})

KR_TRAVEL_INFO_CATALOG.push(...KR_CITY_TRAVEL_INFO)
