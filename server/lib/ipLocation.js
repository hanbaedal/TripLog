const cache = new Map()
let geoQueue = Promise.resolve()

const COUNTRY_KO = {
  'South Korea': '대한민국',
  Korea: '대한민국',
  'Republic of Korea': '대한민국',
  China: '중국',
  Japan: '일본',
  'United States': '미국',
  Australia: '오스트레일리아',
  'United Kingdom': '영국',
  Canada: '캐나다',
  Germany: '독일',
  France: '프랑스',
  Vietnam: '베트남',
  Thailand: '태국',
  Singapore: '싱가포르',
  Taiwan: '대만',
  'Hong Kong': '홍콩',
}

const REGION_KO = {
  Seoul: '서울',
  Busan: '부산',
  Daegu: '대구',
  Incheon: '인천',
  Gwangju: '광주',
  Daejeon: '대전',
  Ulsan: '울산',
  Sejong: '세종',
  'Gyeonggi-do': '경기도',
  'Gangwon-do': '강원도',
  'Chungcheongbuk-do': '충청북도',
  'Chungcheongnam-do': '충청남도',
  'Jeollabuk-do': '전라북도',
  'Jeollanam-do': '전라남도',
  'Gyeongsangbuk-do': '경상북도',
  'Gyeongsangnam-do': '경상남도',
  'Jeju-do': '제주도',
  Beijing: '베이징',
  Shanghai: '상하이',
  Tianjin: '톈진',
  Chongqing: '충칭',
}

function isPrivateIp(ip) {
  if (!ip) return true
  if (ip === '::1' || ip === '127.0.0.1') return true
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true
  const parts = ip.split('.').map(Number)
  if (parts.length === 4 && parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true
  return false
}

function joinPlace(parts) {
  return [...new Set(parts.map((part) => String(part || '').trim()).filter(Boolean))].join(' ')
}

function koreanFallback(country, region, city) {
  return joinPlace([COUNTRY_KO[country] || country, REGION_KO[region] || region, city])
}

function koreanAddress(address) {
  if (!address || typeof address !== 'object') return ''
  return joinPlace([
    address.country,
    address.state || address.province || address.city,
    address.borough || address.city_district || address.county || address.suburb,
  ])
}

async function fetchJson(url, headers) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(4000) })
  if (!res.ok) return null
  return res.json()
}

function enqueueGeo(task) {
  const run = geoQueue.then(task, task)
  geoQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function reverseKorean(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return ''
  return enqueueGeo(async () => {
    try {
      const data = await fetchJson(
        `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=json&accept-language=ko&zoom=12`,
        { 'User-Agent': 'TripLog location lookup' },
      )
      await new Promise((resolve) => setTimeout(resolve, 1000))
      return koreanAddress(data?.address)
    } catch {
      return ''
    }
  })
}

export async function lookupIpLocation(ip, precise = true) {
  const clean = String(ip || '').trim()
  if (!clean) return ''
  if (isPrivateIp(clean)) return '내부 접속'
  const cacheKey = `${precise ? 'ko' : 'fast'}:${clean}`
  if (cache.has(cacheKey)) return cache.get(cacheKey)
  if (precise && cache.has(`ko:${clean}`)) return cache.get(`ko:${clean}`)
  let place = ''
  let lat = NaN
  let lon = NaN
  let fallback = ''
  try {
    const local = await fetchJson(
      `http://ip-api.com/json/${encodeURIComponent(clean)}?fields=status,country,regionName,city,lat,lon`,
    )
    if (local?.status === 'success') {
      lat = Number(local.lat)
      lon = Number(local.lon)
      fallback = koreanFallback(local.country, local.regionName, local.city)
    }
  } catch {
    fallback = ''
  }
  if (!fallback) {
    try {
      const remote = await fetchJson(`https://ipwho.is/${encodeURIComponent(clean)}`)
      if (remote?.success) {
        lat = Number(remote.latitude)
        lon = Number(remote.longitude)
        fallback = koreanFallback(remote.country, remote.region, remote.city)
      }
    } catch {
      fallback = ''
    }
  }
  const korean = precise ? await reverseKorean(lat, lon) : ''
  place = korean || fallback
  cache.set(cacheKey, place)
  if (korean) cache.set(`ko:${clean}`, korean)
  return place
}
