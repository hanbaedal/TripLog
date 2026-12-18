import { chinaLocalMeal } from '../data/chinaLocalMeals.js'
import type { Market, MealSlot, TransportMode, Trip, TripItem } from '../types'
import { resolveDayCity } from './dayCity'

export type LegChoice = {
  id: string
  mode: TransportMode
  title: string
  minutes: number
  cost: number
  note: string
}

export type MealChoice = {
  slot: MealSlot
  title: string
  cost: number
  note: string
}

const KR_MEALS: { key: string; lunch: string[]; dinner: string[]; snack: string[] }[] = [
  { key: '서울', lunch: ['서울 설렁탕', '광장시장 빈대떡', '종로 칼국수'], dinner: ['서울 삼겹살', '광장시장 육회', '종로 콩나물국밥'], snack: ['호떡', '김치전', '붕어빵'] },
  { key: '부산', lunch: ['부산 돼지국밥', '밀면', '동래파전'], dinner: ['부산 회', '돼지국밥', '씨앗호떡'], snack: ['씨앗호떡', '어묵', '비빔당면'] },
  { key: '인천', lunch: ['인천 짬뽕', '차이나타운 짜장', '월미도 회'], dinner: ['인천 짜장면', '월미도 조개구이', '차이나타운 탕수육'], snack: ['공갈빵', '월미도 어묵'] },
  { key: '강원', lunch: ['춘천 닭갈비', '감자옹심이', '속초 오징어순대'], dinner: ['속초 오징어순대·가자미식해', '강릉 초당순두부', '황태구이'], snack: ['강릉 커피', '감자빵', '오징어회'] },
  { key: '춘천', lunch: ['춘천 닭갈비', '감자옹심이', '막국수'], dinner: ['춘천 닭갈비', '막국수', '감자옹심이'], snack: ['감자빵', '막걸리'] },
  { key: '속초', lunch: ['속초 오징어순대', '아바이순대', '회냉면'], dinner: ['속초 회', '가자미식해', '오징어순대'], snack: ['오징어', '닭강정'] },
  { key: '강릉', lunch: ['강릉 초당순두부', '장칼국수', '커피'], dinner: ['초당순두부', '해물짬뽕', '장칼국수'], snack: ['커피', '감자빵'] },
  { key: '제주', lunch: ['제주 고기국수', '흑돼지', '갈치조림'], dinner: ['제주 흑돼지', '갈치조림', '고기국수'], snack: ['오메기떡', '감귤', '옥돔구이'] },
  { key: '경주', lunch: ['경주 콩나물국밥', '황남빵', '쌈밥'], dinner: ['경주 한정식', '콩나물국밥', '교리김밥'], snack: ['황남빵', '찰보리빵'] },
  { key: '전주', lunch: ['전주 비빔밥', '콩나물국밥', '한정식'], dinner: ['전주 한정식', '콩나물국밥', '막걸리'], snack: ['초코파이', '풍뎅이빵', '오징어'] },
  { key: '여수', lunch: ['여수 돌산갓김치 백반', '게장백반', '서대회'], dinner: ['여수 밤바다 회', '게장', '굴구이'], snack: ['게장 주먹밥', '커피'] },
  { key: '광주', lunch: ['광주 송정리 떡갈비', '상추튀김', '육회비빔밥'], dinner: ['송정리 떡갈비', '오리탕', '한정식'], snack: ['상추튀김', '무등산 수박'] },
  { key: '대구', lunch: ['대구 막창', '따로국밥', '납작만두'], dinner: ['막창', '따로국밥', '야시장'], snack: ['납작만두', '씨앗호떡'] },
  { key: '대전', lunch: ['대전 칼국수', '성심당 튀김소보로', '두부두루치기'], dinner: ['칼국수', '두부두루치기', '보문산 삼계탕'], snack: ['튀김소보로', '부추전'] },
  { key: '수원', lunch: ['수원 왕갈비', '통닭', '설렁탕'], dinner: ['수원 왕갈비', '통닭거리', '해장국'], snack: ['통닭', '호떡'] },
]

function pax(trip: Trip): number {
  return Math.max(1, (trip.adults || 1) + (trip.children || 0))
}

function cars(trip: Trip): number {
  return Math.max(1, Math.ceil(pax(trip) / 4))
}

function clockToMin(time: string): number {
  const [h, m] = time.split(':').map((part) => Number(part) || 0)
  return h * 60 + m
}

export function addMinutes(time: string, minutes: number): string {
  const total = (clockToMin(time) + minutes + 24 * 60) % (24 * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function previousAnchor(trip: Trip, sight: TripItem): TripItem | null {
  const rows = trip.items
    .filter((item) => item.dayIndex === sight.dayIndex && item.id !== sight.id && item.time <= sight.time)
    .filter((item) => item.kind === 'sight' || item.kind === 'flight' || item.kind === 'hotel' || item.kind === 'transport')
    .sort((a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title, 'ko'))
  return rows[rows.length - 1] || null
}

function fromAirport(item: TripItem | null): boolean {
  if (!item || item.kind !== 'flight') return false
  return item.flight?.journey !== 'return'
}

/** 방금 넣은 관광지 앞 구간. 공항 도착이면 공항 이동, 아니면 시내 이동. */
export function legChoices(trip: Trip, sight: TripItem): { from: string; choices: LegChoice[] } | null {
  const fromItem = previousAnchor(trip, sight)
  const from = fromItem?.title || (trip.market === 'kr' ? '숙소' : '호텔')
  const people = pax(trip)
  const taxiCars = cars(trip)
  if (fromAirport(fromItem)) {
    const transit = trip.market === 'kr' ? 17000 : 8000
    const taxi = trip.market === 'kr' ? 55000 : 45000
    return {
      from,
      choices: [
        {
          id: 'airport-bus',
          mode: 'bus',
          title: '공항버스',
          minutes: 70,
          cost: transit * people,
          note: `공항에서 시내까지 약 70분. 1인 ${transit.toLocaleString('ko-KR')}원 예상, ${people}명.`,
        },
        {
          id: 'airport-rail',
          mode: trip.market === 'kr' ? 'subway' : 'train',
          title: trip.market === 'kr' ? '공항철도' : '공항선·기차',
          minutes: 55,
          cost: (trip.market === 'kr' ? 4550 : 6000) * people,
          note: '짐이 적고 역이 숙소·첫 관광지와 가까울 때.',
        },
        {
          id: 'airport-taxi',
          mode: 'taxi',
          title: '택시',
          minutes: 45,
          cost: taxi * taxiCars,
          note: `차량 ${taxiCars}대. 통행료는 현장 금액으로 바꾸면 됩니다.`,
        },
      ],
    }
  }
  const fare = trip.market === 'kr' ? 1550 : 1200
  return {
    from,
    choices: [
      {
        id: 'walk',
        mode: 'walk',
        title: '도보',
        minutes: 20,
        cost: 0,
        note: '같은 구역, 1km 안팎일 때. 관광지 안내의 도보 분을 우선합니다.',
      },
      {
        id: 'transit',
        mode: trip.market === 'kr' ? 'subway' : 'subway',
        title: trip.market === 'kr' ? '전철·버스' : '지하철·버스',
        minutes: 40,
        cost: fare * people,
        note: `환승 1회를 가정한 시내 한 구간. 1인 ${fare.toLocaleString('ko-KR')}원, ${people}명.`,
      },
      {
        id: 'taxi',
        mode: 'taxi',
        title: '택시',
        minutes: 20,
        cost: (trip.market === 'kr' ? 12000 : 10000) * taxiCars,
        note: `시내 단거리, 차량 ${taxiCars}대. 4명까지 한 대로 봅니다.`,
      },
      {
        id: 'car',
        mode: 'rentalcar',
        title: '자가용',
        minutes: 25,
        cost: (trip.market === 'kr' ? 4000 : 5000) * taxiCars,
        note: '이미 탄 차의 주유·주차 예상. 렌터카 하루 요금은 별도입니다.',
      },
    ],
  }
}

function krMenu(place: string) {
  return KR_MEALS.find((row) => place.includes(row.key))
}

function dish(market: Market, place: string, slot: 'breakfast' | 'lunch' | 'dinner', dayIndex: number, offset: number): string {
  if (market === 'cn') return chinaLocalMeal(place, slot, dayIndex + offset, '') || `${place} ${slot === 'lunch' ? '중식' : '석식'}`
  const menu = krMenu(place)
  const list = menu?.[slot === 'dinner' ? 'dinner' : 'lunch'] || ['현지 백반', '지역 국밥', '시장 분식']
  return list[(dayIndex + offset) % list.length]
}

function snack(market: Market, place: string, dayIndex: number): string {
  if (market === 'cn') return chinaLocalMeal(place, 'breakfast', dayIndex + 1, '') || '길거리 간식'
  const menu = krMenu(place)
  const list = menu?.snack || ['호떡', '어묵', '빵']
  return list[dayIndex % list.length]
}

/** 오전에 넣은 관광지면 중식, 오후면 석식, 그리고 간식. */
export function mealChoices(trip: Trip, sight: TripItem): MealChoice[] {
  const place = resolveDayCity(trip, sight.dayIndex, sight.time).label || trip.destination || ''
  const market = trip.market === 'cn' ? 'cn' : 'kr'
  const people = pax(trip)
  const dayItems = trip.items.filter((item) => item.dayIndex === sight.dayIndex)
  const has = (slot: MealSlot) => dayItems.some((item) => item.kind === 'meal' && item.mealSlot === slot)
  const morning = sight.time < '12:00'
  const out: MealChoice[] = []
  if (morning && !has('lunch')) {
    out.push({
      slot: 'lunch',
      title: dish(market, place, 'lunch', sight.dayIndex, 0),
      cost: (market === 'kr' ? 14000 : 12000) * people,
      note: `${place} 중식. 오전 마지막 관광지 다음 식사로 둡니다.`,
    })
    out.push({
      slot: 'lunch',
      title: dish(market, place, 'lunch', sight.dayIndex, 1),
      cost: (market === 'kr' ? 16000 : 14000) * people,
      note: '같은 도시에서 다른 토속 메뉴.',
    })
  }
  if (!morning && !has('dinner')) {
    out.push({
      slot: 'dinner',
      title: dish(market, place, 'dinner', sight.dayIndex, 0),
      cost: (market === 'kr' ? 22000 : 20000) * people,
      note: `${place} 석식. 오후 관광이 끝난 뒤 식사입니다.`,
    })
    out.push({
      slot: 'dinner',
      title: dish(market, place, 'dinner', sight.dayIndex, 1),
      cost: (market === 'kr' ? 28000 : 24000) * people,
      note: '같은 도시에서 다른 저녁 메뉴.',
    })
  }
  if (!has('snack')) {
    out.push({
      slot: 'snack',
      title: snack(market, place, sight.dayIndex),
      cost: (market === 'kr' ? 6000 : 5000) * people,
      note: '이동이 긴 구간의 간식. 식당 예약은 아닙니다.',
    })
  }
  return out
}
