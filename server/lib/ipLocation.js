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

const CLOUDFLARE_V4 = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
]

function ipv4ToInt(ip) {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]
}

function inCidr(ip, cidr) {
  const [base, bitsText] = cidr.split('/')
  const ipInt = ipv4ToInt(ip)
  const baseInt = ipv4ToInt(base)
  const bits = Number(bitsText)
  if (ipInt == null || baseInt == null || !Number.isInteger(bits)) return false
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  return (ipInt & mask) === (baseInt & mask)
}

export function isCloudflareIp(ip) {
  return CLOUDFLARE_V4.some((cidr) => inCidr(String(ip || ''), cidr))
}

function relayLabel(org, isp, ip) {
  const text = `${org || ''} ${isp || ''}`
  if (/warp/i.test(text)) return 'Cloudflare WARP 경유'
  if (/cloudflare/i.test(text) || isCloudflareIp(ip)) return 'Cloudflare 경유'
  return ''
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

export function koreanAddress(address) {
  if (!address || typeof address !== 'object') return ''
  const province = address.state || address.province || ''
  const city = address.city || address.town || address.municipality || ''
  const district = address.borough || address.city_district || address.county || ''
  const parts = [address.country]
  if (province) parts.push(province)
  if (city && city !== province) parts.push(city)
  if (district && district !== city && district !== province) parts.push(district)
  else if (!district && address.suburb && address.suburb !== city) parts.push(address.suburb)
  return joinPlace(parts)
}

export function locationNeedsCity(location) {
  const text = String(location || '')
  if (!text || text === '내부 접속' || text === '위치 확인 불가') return false
  const hasProvince = /(?:^|\s)\S*도(?:\s|$)/.test(text)
  const hasDistrict = /(?:^|\s)\S+구(?:\s|$)/.test(text)
  const hasCity = /(?:^|\s)\S+시(?:\s|$)/.test(text)
  return hasProvince && hasDistrict && !hasCity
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
  const cacheKey = `${precise ? 'ko' : 'fast'}:v3:${clean}`
  if (cache.has(cacheKey)) return cache.get(cacheKey)
  let place = ''
  let lat = NaN
  let lon = NaN
  let fallback = ''
  let relay = ''
  try {
    const local = await fetchJson(
      `http://ip-api.com/json/${encodeURIComponent(clean)}?fields=status,country,regionName,city,lat,lon,isp,org`,
    )
    if (local?.status === 'success') {
      lat = Number(local.lat)
      lon = Number(local.lon)
      fallback = koreanFallback(local.country, local.regionName, local.city)
      relay = relayLabel(local.org, local.isp, clean)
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
        relay = relayLabel(remote.connection?.org, remote.connection?.isp, clean)
      }
    } catch {
      fallback = ''
    }
  }
  if (!relay && isCloudflareIp(clean)) relay = 'Cloudflare 경유'
  const korean = precise ? await reverseKorean(lat, lon) : ''
  place = joinPlace([relay, korean || fallback])
  cache.set(cacheKey, place)
  return place
}
