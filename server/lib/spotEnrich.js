import { CITY_REGION_ZH } from '../../src/data/spotLocale.js'

function baiduCityFromRegion(regionZh) {
  const m = String(regionZh || '').match(/([\u4e00-\u9fa5]+市)/)
  return m?.[1] || regionZh
}

export async function translateKoToZh(text, apiKey) {
  const q = String(text || '').trim()
  if (!q || !apiKey) return null
  const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, source: 'ko', target: 'zh-CN', format: 'text' }),
  })
  if (!res.ok) return null
  const data = await res.json()
  return data?.data?.translations?.[0]?.translatedText?.trim() || null
}

async function baiduGeocode({ address, city, ak }) {
  const url = new URL('https://api.map.baidu.com/geocoding/v3/')
  url.searchParams.set('address', address)
  url.searchParams.set('city', city)
  url.searchParams.set('output', 'json')
  url.searchParams.set('ak', ak)
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.json()
  if (data.status !== 0 || !data.result?.location) return null
  return data.result.location
}

async function baiduReverseAddress({ lat, lng, ak }) {
  const url = new URL('https://api.map.baidu.com/reverse_geocoding/v3/')
  url.searchParams.set('ak', ak)
  url.searchParams.set('output', 'json')
  url.searchParams.set('coordtype', 'bd09ll')
  url.searchParams.set('location', `${lat},${lng}`)
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.json()
  if (data.status !== 0) return null
  return (
    data.result?.formatted_address?.trim() ||
    data.result?.sematic_description?.trim() ||
    null
  )
}

/**
 * 2단계: 바이두 지오코딩 + 역지오코딩으로 中文地址
 * (한글 명칭·힌트만 있어도 검색 시도, 있으면 중문 명칭으로 정밀화)
 */
export async function resolveAddressZh({ nameZh, nameKo, cityId, hintZh, hintKo, ak }) {
  const regionZh = CITY_REGION_ZH[cityId] || ''
  const labelZh = String(nameZh || '').trim()
  const labelKo = String(nameKo || '').trim()
  if (!regionZh || (!labelZh && !labelKo)) return null
  const fallback = `${regionZh}${labelZh || labelKo}`
  if (!ak) return fallback

  const city = baiduCityFromRegion(regionZh)
  const query = [regionZh, labelZh, labelKo, hintZh, hintKo].filter(Boolean).join('')
  const loc = await baiduGeocode({ address: query, city, ak })
  if (!loc) return fallback

  const formatted = await baiduReverseAddress({ lat: loc.lat, lng: loc.lng, ak })
  return formatted || fallback
}

/**
 * @param {{ name: string; cityId: string; hint?: string; translateOnly?: boolean }} input
 */
export async function enrichSpotFields(input) {
  const notices = []
  const name = String(input.name || '').trim()
  const cityId = String(input.cityId || '').trim()
  const hint = String(input.hint || '').trim()
  const regionZh = CITY_REGION_ZH[cityId] || ''

  if (!name) {
    return { nameZh: '', addressZh: '', notices: ['한글 명칭이 필요합니다.'] }
  }
  if (!regionZh) {
    return { nameZh: '', addressZh: '', notices: ['이 도시는 중문 주소 자동 채우기를 지원하지 않습니다.'] }
  }

  const googleKey = process.env.GOOGLE_TRANSLATE_API_KEY || ''
  const baiduAk = process.env.BAIDU_MAP_AK || ''

  if (input.translateOnly) {
    let nameZhOnly = ''
    if (googleKey) {
      nameZhOnly = (await translateKoToZh(name, googleKey)) || ''
      if (!nameZhOnly) notices.push('Google 번역에 실패했습니다. 중문 명칭을 직접 입력해 주세요.')
    } else {
      notices.push('GOOGLE_TRANSLATE_API_KEY가 설정되지 않아 3단계(구글 번역)를 건너뜁니다.')
    }
    return { nameZh: nameZhOnly, addressZh: '', notices }
  }

  // 2단계: 百度 주소 (한글 명칭 기준)
  let addressZh = ''
  if (baiduAk) {
    addressZh =
      (await resolveAddressZh({ nameKo: name, cityId, hintKo: hint, ak: baiduAk })) || ''
    if (!addressZh) notices.push('百度에서 주소를 찾지 못했습니다.')
  } else {
    notices.push('BAIDU_MAP_AK가 없어 2단계(百度 주소)를 건너뜁니다.')
  }

  // 3단계: Google 중문 명칭
  let nameZh = ''
  if (googleKey) {
    const translated = await translateKoToZh(name, googleKey)
    if (translated) nameZh = translated
    else notices.push('Google 번역에 실패했습니다. 중문 명칭을 직접 입력해 주세요.')
  } else {
    notices.push('GOOGLE_TRANSLATE_API_KEY가 설정되지 않아 3단계(구글 번역)를 건너뜁니다.')
  }

  let hintZh = ''
  if (hint && googleKey) {
    hintZh = (await translateKoToZh(hint, googleKey)) || ''
  }

  // 중문 명칭이 생기면 百度 주소를 한 번 더 정밀 검색
  if (nameZh && baiduAk) {
    const refined = await resolveAddressZh({ nameZh, nameKo: name, cityId, hintZh, hintKo: hint, ak: baiduAk })
    const coarse = `${regionZh}${name}`
    if (refined && (!addressZh || addressZh === coarse || addressZh.endsWith(name))) {
      addressZh = refined
    } else if (refined && !addressZh) {
      addressZh = refined
    }
    if (addressZh === `${regionZh}${nameZh}`) {
      notices.push('百度에서 정확한 주소를 찾지 못해 조합 주소를 사용했습니다.')
    }
  } else if (!baiduAk && nameZh) {
    addressZh = addressZh || `${regionZh}${nameZh}`
  }

  return { nameZh, addressZh, notices }
}