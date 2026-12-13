/** 한국관광100선(2025·2026) 권역별 — 문화체육관광부·한국관광공사 */

import { KR_ATTRACTION_CITIES, krCityInfoId } from './krAttractionCities.js'
import { KR_GALLERY_PHOTOS } from './krGalleryCatalog.js'
import { KR_TRAVEL_SPOT_CATALOG } from './krTravelSpotCatalog.js'
import { spotBelongsToPlace } from './krAttractionCities.js'
import { spotPhotoAllowed } from './blockedSpotPhotos.js'
import { PHOTO_CREDITS as photoCredits } from './photoCredits.js'

function gallerySrc(photoId) {
  return KR_GALLERY_PHOTOS.find((row) => row.id === photoId)?.src || ''
}

export const KR_TRAVEL_INFO_CATALOG = [
  {
    id: 'info-kr-seoul',
    market: 'kr',
    place: '서울특별시',
    title: '서울특별시',
    body: '서울특별시의 궁궐, 한옥 골목, 한강, 시장을 함께 소개합니다. 경복궁·종묘·북촌·광장시장처럼 지하철로 이어지는 도심 일정에 맞습니다.',
    photoId: 'kr-seoul',
    src: gallerySrc('kr-seoul'),
    catalog: true,
    sort: 0,
    spotCount: 19,
  },
  {
    id: 'info-kr-gangwon',
    market: 'kr',
    place: '강원특별자치도',
    title: '강원특별자치도',
    body: '강원특별자치도는 설악산, 남이섬, 속초 바다, 강릉 해안이 한 권역에 있습니다. 산간과 동해안을 잇는 일정은 자차나 렌터카가 편합니다.',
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
    place: '경기도',
    title: '경기도',
    body: '경기도는 수원화성, 두물머리, 아침고요수목원, 헤이리처럼 서울 바깥의 역사와 자연 코스가 중심입니다. 도시마다 카드로 나눠 관광지를 봅니다.',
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
    place: '제주특별자치도',
    title: '제주특별자치도',
    body: '제주특별자치도는 성산일출봉, 우도, 비자림, 한라산, 올레길과 함께 협재, 만장굴, 천지연까지 동서부를 나눠 소개합니다. 항공과 렌터카 일정에 맞습니다.',
    photoId: 'kr-jeju',
    src: gallerySrc('kr-jeju'),
    catalog: true,
    sort: 6,
    spotCount: 6,
  },
]

const REGION_CARDS = [
  ['info-kr-jeonnam-gwangju', '전남광주통합특별시', '광주 무등산과 순천만, 여수 밤바다, 목포 원도심을 한 통합특별시 안에서 소개합니다.', 'kr-jeolla'],
  ['info-kr-chungbuk', '충청북도', '청주 상당산성, 단양 도담삼봉과 잔도, 제천 청풍호, 보은 법주사를 소개합니다.', 'kr-chungcheong'],
  ['info-kr-chungnam', '충청남도', '공주 공산성, 부여 백제 유적, 태안 꽃지, 보령 대천, 아산 현충사를 소개합니다.', 'kr-chungcheong'],
  ['info-kr-gyeongbuk', '경상북도', '경주 불국사와 동궁과 월지, 안동 하회마을과 도산서원, 포항 해안을 소개합니다.', 'kr-gyeongsang'],
  ['info-kr-gyeongnam', '경상남도', '진주성, 통영 동피랑, 남해 독일마을, 거제 식물원, 창녕 우포늪을 소개합니다.', 'kr-gyeongsang'],
  ['info-kr-jeonbuk', '전북특별자치도', '전주 한옥마을과 경기전, 남원 광한루, 내장산, 마이산, 변산반도를 소개합니다.', 'kr-jeolla'],
]

for (const [id, title, body, photoId] of REGION_CARDS) {
  KR_TRAVEL_INFO_CATALOG.push({
    id,
    market: 'kr',
    place: title,
    title,
    body,
    photoId,
    src: gallerySrc(photoId),
    catalog: true,
    sort: 8,
    spotCount: 0,
  })
}

function cityCover(slug) {
  const spot = KR_TRAVEL_SPOT_CATALOG.find((row) => (row.cityIds?.includes(krCityInfoId(slug)) || row.cityId === krCityInfoId(slug)) && spotPhotoAllowed(row.id) && (!String(row.id).includes('-extra-') || photoCredits[row.id]))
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
    title: city.provinceLabel.endsWith('시') && city.province === city.slug ? city.provinceLabel : city.label,
    body: `${city.provinceLabel} ${city.label}의 관광지입니다. ${names.slice(0, 4).join(' · ')}의 위치, 볼거리, 이동 방법을 소개합니다.`,
    photoId: cover.photoId,
    src: cover.src,
    catalog: true,
    sort: 20 + index,
    spotCount: names.length,
  }
})

KR_TRAVEL_INFO_CATALOG.push(...KR_CITY_TRAVEL_INFO)

for (const card of KR_TRAVEL_INFO_CATALOG) {
  if (!card.catalog || card.market !== 'kr') continue
  const count = KR_TRAVEL_SPOT_CATALOG.filter((spot) => spotBelongsToPlace(spot, card.id)).length
  if (count) card.spotCount = count
}
