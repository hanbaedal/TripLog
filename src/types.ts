export type Market = 'kr' | 'cn'

export type ItemKind = 'flight' | 'hotel' | 'meal' | 'sight' | 'transport' | 'shopping' | 'reserve'

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'latenight' | 'snack' | 'drink' | 'alcohol'

export type TransportMode =
  | 'train'
  | 'subway'
  | 'bus'
  | 'tourbus'
  | 'ferry'
  | 'taxi'
  | 'rentalcar'
  | 'walk'
  | 'other'

export type SightType = 'mountain' | 'lake' | 'beach' | 'palace' | 'temple' | 'town' | 'park'

export type ShoppingType =
  | 'dutyfree'
  | 'mall'
  | 'outlet'
  | 'market'
  | 'nightmarket'
  | 'supermarket'
  | 'street'

export type FlightFields = {
  departTerminal?: string
  destination?: string
  arriveTime?: string
  arriveTerminal?: string
  flightNo?: string
  airline?: string
  departDate?: string
  arriveDate?: string
  /** 출국·귀국·여행 중 도시 이동 */
  journey?: 'outbound' | 'return' | 'city'
  /** 직항·경유(같은 편명)·환승(다른 편명) */
  journeyKind?: 'direct' | 'layover' | 'connection'
  fromCode?: string
  /** 같은 항공편의 중간 공항. 비행기는 바뀌지 않는다. */
  layovers?: {
    code: string
    arriveDate: string
    arriveTime: string
    departDate: string
    departTime: string
  }[]
}

export type TravelerKind = 'adult' | 'child' | 'infant'

export type TravelerInfo = {
  kind: TravelerKind
  passportName: string
  passportNo: string
  passportExpiry: string
  birthDate: string
  nationality: string
}

export type TripPrivateInfo = {
  passportName: string
  passportNo: string
  passportExpiry: string
  birthDate: string
  nationality: string
  emergencyContact: string
  /** 이번 여행 인원. 성인·소아·유아 순서. */
  travelers?: TravelerInfo[]
}

export type TripItem = {
  id: string
  dayIndex: number
  time: string
  /** 시작 시각부터 끝 시각까지. 다음 일정의 시작은 이 끝 시각이다. */
  durationMinutes?: number
  kind: ItemKind
  title: string
  subtitle?: string
  place?: string
  note?: string
  photo?: string
  photoId?: string
  /** @deprecated budgetCost 사용 */
  cost?: number
  budgetCost?: number
  actualCost?: number
  actualPeople?: number
  mealSlot?: MealSlot
  sightType?: SightType
  shoppingType?: ShoppingType
  transportMode?: TransportMode
  source?: 'manual' | 'connect'
  flight?: FlightFields
}

export type Trip = {
  id: string
  title: string
  destination: string
  startDate: string
  endDate: string
  adults: number
  children: number
  infants?: number
  /** 작성자만 보는 출국 정보. 추천 일정·공유 링크에는 넣지 않는다. */
  privateInfo?: TripPrivateInfo
  items: TripItem[]
  market?: Market
  updatedAt?: string
  savedByUser?: boolean
  publishedSampleId?: string
  shareId?: string
  /** 공유 카드에 쓰는 갤러리 사진 */
  coverPhotoId?: string
  /** 여행 중 참고사항. 줄마다 번호가 붙는다. */
  notes?: string
  /** 국내 새 여행에서 먼저 고른 교통편 */
  setupTransport?: 'car' | 'subway' | 'bus' | 'train' | 'flight'
  /** 출국 항공에만 넣는 항공권 비용. 상세 일정 항공 예산으로 집계한다. */
  flightFare?: FlightFare
}

export type FlightFare = {
  /** 초기 예산 */
  budget?: number
  purchase1?: number
  purchase2?: number
  purchase3?: number
}

export type SampleRecord = {
  id: string
  sort: number
  nights: number
  place: string
  title: string
  destination: string
  market?: Market
  region?: string
  trip: Trip
  ownerId?: string
  ownerName?: string
  sourceTripId?: string
}

export type AuthProvider = 'email' | 'kakao' | 'google'

export type User = {
  id: string
  email: string
  name: string
  phone?: string
  role?: 'user' | 'supervisor'
  authProvider?: AuthProvider
}

export type GalleryCategory = 'sight' | 'meal' | 'hotel' | 'transport' | 'flight' | (string & {})

export type FoodType =
  | 'beijingkaoya'
  | 'mapodoufu'
  | 'gongbaojiding'
  | 'tangculiji'
  | 'huoguo'
  | 'jiaozi'
  | 'xiaolongbao'
  | 'chaofan'
  | 'chunjuan'
  | 'lamian'
  | string

export type GalleryPhoto = {
  id: string
  title: string
  src: string
  city?: string
  /** 관광지가 걸친 도시. 갤러리 도시 필터는 이 목록도 본다. */
  cities?: string[]
  category?: GalleryCategory
  sightType?: SightType
  market?: Market
  ownerId?: string
  ownerName?: string
  at?: string
  catalog?: boolean
  /** 서버에 이미지 바이너리가 없음 (재업로드 필요) */
  mediaMissing?: boolean
}

export type BoardComment = {
  id: string
  name: string
  body: string
  at: string
  ownerId?: string
}

export type BoardPost = {
  id: string
  name: string
  title: string
  body: string
  at: string
  ownerId?: string
  comments?: BoardComment[]
}

export type TravelInfo = {
  id: string
  place: string
  title: string
  body: string
  photoId?: string
  src?: string
  sort?: number
  market?: Market
  spotCount?: number
  catalog?: boolean
  ownerId?: string
  ownerName?: string
  at?: string
}

export type TravelSpot = {
  id: string
  cityId: string
  /** 국내 관광지가 속한 권역. 권역 페이지는 이 값으로 관광지를 모은다. */
  provinceId?: string
  adminId?: string
  adminIds?: string[]
  /** 관광지가 걸친 도시. 없으면 cityId만 쓴다. */
  cityIds?: string[]
  name: string
  nameZh?: string
  addressZh?: string
  body: string
  tip: string
  subwayLine?: string
  subwayStation?: string
  subwayRegion?: string
  subwayExit?: string
  walkMin?: number
  photoId?: string
  src?: string
  sort?: number
  market?: Market
  catalog?: boolean
  ownerId?: string
  ownerName?: string
  at?: string
}

export type Inquiry = {
  id: string
  name: string
  email: string
  message: string
  at: string
  ownerId?: string
  reply?: string
  replyAt?: string
}

export type FlightOffer = {
  id: string
  airline: string
  airlineCode: string
  flightNo: string
  from: string
  to: string
  fromCity: string
  toCity: string
  date: string
  depart: string
  arrive: string
  plusDay: number
  duration: string
  stops: number
  cabin: string
  price: number
  seats: number
  detail?: string
  terminal?: string
}

export type HotelOffer = {
  id: string
  name: string
  city: string
  area: string
  stars: number
  nightly: number
  rating: number
  amenities: string[]
}
