import { TRAVEL_SPOT_CATALOG } from './travelSpotCatalog.js'
import { CN_FAMOUS_SPOTS } from './cnFamousCatalog.js'
import { KR_TRAVEL_SPOT_CATALOG } from './krTravelSpotCatalog.js'

const ALIASES = {
  '설악산 국립공원(권금성)': '설악산 국립공원',
  '공주 무령왕릉·왕릉원': '공주 무령왕릉과 왕릉원',
  '부여 궁남지': '서동공원과 궁남지',
  '수원 화성 성곽길': '수원화성',
  '동궁과 월지(안압지)': '경주 동궁과 월지',
  '광안리 해변': '광안리해수욕장',
  '해운대·더베이101': '해운대해수욕장',
  '대릉원·황리단길': '경주 황리단길',
  '한국민속촌(야간)': '한국민속촌',
  '두푸초당': '두보초당',
  '천문산': '톈먼산',
}

const SPOTS = [...TRAVEL_SPOT_CATALOG, ...CN_FAMOUS_SPOTS, ...KR_TRAVEL_SPOT_CATALOG]

export function catalogSightName(title) {
  const raw = String(title || '').trim()
  if (!raw) return raw
  if (ALIASES[raw]) return ALIASES[raw]
  const hit = SPOTS.find((spot) => spot.name === raw || spot.nameZh === raw)
  return hit?.name || raw
}
