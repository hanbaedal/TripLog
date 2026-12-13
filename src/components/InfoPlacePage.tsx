import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { PageShell } from './PageShell'
import {
  canEditTravelSpot,
  enrichTravelSpot,
  enrichTravelSpotCatalog,
  findTravelInfo,
  listTravelSpots,
  removeTravelSpot,
  saveTravelSpot,
} from '../lib/community'
import { isSupervisor } from '../lib/auth'
import { cityGalleryId } from '../data/galleryCatalog.js'
import { SUBWAY_LINES } from '../data/krSubwayTravelCatalog.js'
import { CITY_REGION_ZH } from '../data/spotLocale.js'
import { loadGalleryPhotos, resolvePhotoSrc } from '../lib/galleryResolve'
import { formatSpotLabel, mapSearchLinks } from '../lib/mapLinks'
import { PHOTO_CREDITS as photoCredits } from '../data/photoCredits.js'

function photoCredit(id?: string) {
  const row = id ? photoCredits[id as keyof typeof photoCredits] : null
  if (!row || typeof row !== 'object') return ''
  const credit = row as { artist?: string; license?: string }
  return [credit.artist, credit.license].filter(Boolean).join(' · ')
}
import type { GalleryPhoto, TravelInfo, TravelSpot } from '../types'
import type { SiteNav } from '../lib/siteNav'

type Props = SiteNav & {
  cityId: string
}

function lineInk(hex: string): string {
  const raw = hex.replace('#', '')
  if (raw.length !== 6) return '#fff'
  const r = Number.parseInt(raw.slice(0, 2), 16)
  const g = Number.parseInt(raw.slice(2, 4), 16)
  const b = Number.parseInt(raw.slice(4, 6), 16)
  const luminance = (r * 299 + g * 587 + b * 114) / 1000
  return luminance > 155 ? '#1c1914' : '#fff'
}

export function InfoPlacePage({ cityId, ...nav }: Props) {
  const [city, setCity] = useState<TravelInfo | null>(null)
  const [spots, setSpots] = useState<TravelSpot[]>([])
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [writing, setWriting] = useState(false)
  const [editing, setEditing] = useState<TravelSpot | null>(null)
  const [name, setName] = useState('')
  const [nameZh, setNameZh] = useState('')
  const [addressZh, setAddressZh] = useState('')
  const [body, setBody] = useState('')
  const [tip, setTip] = useState('')
  const [locationHint, setLocationHint] = useState('')
  const [enrichNote, setEnrichNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [enriching, setEnriching] = useState(false)
  const [subwayLine, setSubwayLine] = useState<string>('all')

  const isSubwayGuide = cityId === 'info-kr-subway'
  const isSubwayMenu = isSubwayGuide && nav.view === 'subway'
  const supportsZhEnrich =
    nav.market === 'cn' && !isSubwayGuide && Boolean(CITY_REGION_ZH[cityId as keyof typeof CITY_REGION_ZH])
  const supervisor = isSupervisor(nav.user)

  useEffect(() => {
    void findTravelInfo(cityId).then((row) => setCity(row ?? null))
    void listTravelSpots(cityId).then(setSpots)
    void loadGalleryPhotos().then(setPhotos)
  }, [cityId])

  const cards = useMemo(
    () => [...spots].sort((a, b) => (a.sort || 80) - (b.sort || 80) || a.name.localeCompare(b.name, 'ko')),
    [spots],
  )

  const subwayLineMap = useMemo(() => new Map(SUBWAY_LINES.map((row) => [row.id, row])), [])

  const filteredCards = useMemo(() => {
    if (!isSubwayGuide || subwayLine === 'all') return cards
    return cards.filter((row) => row.subwayLine === subwayLine)
  }, [cards, isSubwayGuide, subwayLine])

  const groupedSubwayCards = useMemo(() => {
    if (!isSubwayGuide || subwayLine !== 'all') return null
    const groups = new Map<string, TravelSpot[]>()
    for (const row of filteredCards) {
      const key = row.subwayLine || 'other'
      const list = groups.get(key) || []
      list.push(row)
      groups.set(key, list)
    }
    return SUBWAY_LINES.filter((line) => groups.has(line.id)).map((line) => ({
      line,
      spots: groups.get(line.id) || [],
    }))
  }, [filteredCards, isSubwayGuide, subwayLine, subwayLineMap])

  function subwayAccessLabel(spot: TravelSpot): string {
    const line = subwayLineMap.get(spot.subwayLine || '')
    const parts: string[] = []
    if (line) parts.push(line.label)
    if (spot.subwayStation) parts.push(spot.subwayStation)
    if (spot.subwayExit) parts.push(`${spot.subwayExit} 출구`)
    if (spot.walkMin) parts.push(`도보 ${spot.walkMin}분`)
    return parts.join(' · ')
  }

  function renderSpotCard(spot: TravelSpot) {
    const maps = mapSearchLinks(
      {
        cityKo: place,
        spotKo: spot.name,
        cityZh: CITY_REGION_ZH[cityId as keyof typeof CITY_REGION_ZH],
        nameZh: spot.nameZh,
        addressZh: spot.addressZh,
      },
      nav.market,
    )
    const spotPhotoId = spot.photoId || cityPhotoId
    const spotPhoto = resolvePhotoSrc(spotPhotoId, photos, spot.src)
    const access = isSubwayGuide ? subwayAccessLabel(spot) : ''

    return (
      <article className={`travel-card${spotPhoto ? '' : ' travel-card-text'}`} key={spot.id}>
        {spotPhoto ? <img src={spotPhoto} alt="" /> : null}
        <div className="travel-card-body">
          <h3>{formatSpotLabel(spot, nav.market)}</h3>
          {access ? <p className="subway-access">{access}</p> : null}
          {nav.market === 'cn' && spot.addressZh ? <p className="travel-address">{spot.addressZh}</p> : null}
          <p>{spot.body}</p>
          {spot.tip ? <p className="muted">{spot.tip}</p> : null}
          {photoCredit(spot.photoId || spot.id) ? <p className="muted">{photoCredit(spot.photoId || spot.id)}</p> : null}
          <div className="travel-map-links">
            {nav.market === 'kr' ? (
              <>
                <a className="travel-map-link" href={maps.naver} target="_blank" rel="noreferrer">
                  네이버 지도
                </a>
                <a className="travel-map-link" href={maps.kakao} target="_blank" rel="noreferrer">
                  카카오맵
                </a>
              </>
            ) : (
              <a className="travel-map-link" href={maps.baidu} target="_blank" rel="noreferrer">
                百度地图
              </a>
            )}
            <a className="travel-map-link" href={maps.google} target="_blank" rel="noreferrer">
              Google Maps
            </a>
          </div>
          {canEditTravelSpot(spot, nav.user) ? (
            <div className="nav-actions">
              <button className="btn ghost" type="button" onClick={() => startEdit(spot)}>
                수정
              </button>
              <button className="btn ghost" type="button" onClick={() => void remove(spot.id)}>
                삭제
              </button>
            </div>
          ) : null}
        </div>
      </article>
    )
  }

  const cityPhotoId = city?.photoId || cityGalleryId(cityId)

  function reset() {
    setWriting(false)
    setEditing(null)
    setName('')
    setNameZh('')
    setAddressZh('')
    setBody('')
    setTip('')
    setLocationHint('')
    setEnrichNote('')
    setError('')
  }

  function startWrite() {
    if (!nav.user) {
      nav.go.auth()
      return
    }
    setWriting(true)
    setEditing(null)
    setName('')
    setNameZh('')
    setAddressZh('')
    setBody('')
    setTip('')
    setLocationHint('')
    setEnrichNote('')
    setError('')
  }

  function startEdit(spot: TravelSpot) {
    setWriting(true)
    setEditing(spot)
    setName(spot.name)
    setNameZh(spot.nameZh || '')
    setAddressZh(spot.addressZh || '')
    setBody(spot.body)
    setTip(spot.tip)
    setLocationHint('')
    setEnrichNote('')
    setError('')
  }

  async function runEnrich() {
    if (!name.trim()) {
      setError('한글 명칭을 먼저 입력해 주세요.')
      return
    }
    setEnriching(true)
    setError('')
    setEnrichNote('')
    try {
      const out = await enrichTravelSpot({
        name: name.trim(),
        cityId,
        hint: locationHint.trim() || undefined,
      })
      if (out.nameZh) setNameZh(out.nameZh)
      if (out.addressZh) setAddressZh(out.addressZh)
      setEnrichNote(out.notices.length ? out.notices.join(' ') : '중문 명칭·주소를 채웠습니다.')
    } catch (err) {
      setError(err instanceof Error ? err.message : '자동 채우기에 실패했습니다.')
    } finally {
      setEnriching(false)
    }
  }

  async function runCatalogEnrich() {
    if (!supervisor || !window.confirm('카탈로그 관광지의 비어 있는 중문·주소를 채울까요?')) return
    setBusy(true)
    try {
      const out = await enrichTravelSpotCatalog(cityId)
      await listTravelSpots(cityId).then(setSpots)
      setEnrichNote(`카탈로그 ${out.updated}건 보완 (전체 ${out.total}건)`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '일괄 보완에 실패했습니다.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!nav.user) {
      nav.go.auth()
      return
    }
    if (!name.trim() || !body.trim()) {
      setError('이름과 설명이 필요합니다.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const saved = await saveTravelSpot({
        id: editing?.id,
        cityId,
        name: name.trim(),
        nameZh: nameZh.trim(),
        addressZh: addressZh.trim(),
        body: body.trim(),
        tip: tip.trim(),
        photoId: cityPhotoId,
        sort: editing?.sort,
        ownerId: nav.user.id,
        ownerName: nav.user.name,
      })
      setSpots((cur) => {
        const next = cur.some((row) => row.id === saved.id)
          ? cur.map((row) => (row.id === saved.id ? saved : row))
          : [...cur, saved]
        return next
      })
      reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    if (!window.confirm('이 관광지를 삭제할까요?')) return
    try {
      await removeTravelSpot(id)
      setSpots((cur) => cur.filter((row) => row.id !== id))
      if (editing?.id === id) reset()
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '삭제하지 못했습니다.')
    }
  }

  if (!city) {
    return (
      <PageShell {...nav}>
        <section className="wrap section">
          <div className="section-head">
            <h2>여행 정보</h2>
            <button className="btn ghost" type="button" onClick={nav.go.info}>
              목록
            </button>
          </div>
        </section>
      </PageShell>
    )
  }

  const place = city.place
  const cityPhoto = resolvePhotoSrc(cityPhotoId, photos, city.src)

  return (
    <PageShell {...nav}>
      <section className="wrap section">
        <div className="section-head">
          <h2>{isSubwayMenu ? '전철타고 (서울·인천·경기)' : `${place} 관광지`}</h2>
          <div className="nav-actions">
            {!isSubwayMenu ? (
              <button className="btn ghost" type="button" onClick={nav.go.info}>
                목록
              </button>
            ) : null}
            {nav.user ? (
              <button className="btn" type="button" onClick={startWrite}>
                추가
              </button>
            ) : null}
            {supervisor && supportsZhEnrich ? (
              <button className="btn ghost" type="button" disabled={busy} onClick={() => void runCatalogEnrich()}>
                카탈로그 중문 보완
              </button>
            ) : null}
          </div>
        </div>

        <article className="info-card travel-city-intro">
          <img className="gallery-preview" src={cityPhoto} alt="" />
          <h3>{city.title}</h3>
          <p>{city.body}</p>
        </article>

        {writing ? (
          <form className="board-form travel-spot-form" onSubmit={(e) => void submit(e)}>
            <label className="travel-spot-field">
              <span>1. 관광지 (한글 명칭)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 스타광장" required />
            </label>
            {supportsZhEnrich ? (
              <>
                <label className="travel-spot-field">
                  <span>위치 힌트 (선택)</span>
                  <input
                    value={locationHint}
                    onChange={(e) => setLocationHint(e.target.value)}
                    placeholder="예: 싱하이 구 · 민속거리 근처"
                  />
                </label>
                <div className="travel-spot-enrich-row">
                  <button
                    className="btn ghost"
                    type="button"
                    disabled={enriching || !name.trim()}
                    onClick={() => void runEnrich()}
                  >
                    {enriching ? '채우는 중…' : '2·3단계 자동 채우기'}
                  </button>
                  <span className="muted">2.百度 주소 → 3.Google 中文名</span>
                </div>
                <label className="travel-spot-field">
                  <span>2. 中文地址 (百度)</span>
                  <input
                    value={addressZh}
                    onChange={(e) => setAddressZh(e.target.value)}
                    placeholder="百度地图 검색용 주소"
                  />
                </label>
                <label className="travel-spot-field">
                  <span>3. 中文名称 (Google)</span>
                  <input value={nameZh} onChange={(e) => setNameZh(e.target.value)} placeholder="자동 번역 후 수정 가능" />
                </label>
              </>
            ) : (
              <>
                <input value={nameZh} onChange={(e) => setNameZh(e.target.value)} placeholder="中文名称 (선택)" />
                <input
                  value={addressZh}
                  onChange={(e) => setAddressZh(e.target.value)}
                  placeholder="中文地址 (선택)"
                />
              </>
            )}
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} placeholder="설명" required />
            <textarea value={tip} onChange={(e) => setTip(e.target.value)} rows={2} placeholder="찾아가는 힌트 (교통·입구 등)" />
            {enrichNote ? <p className="muted travel-spot-enrich-note">{enrichNote}</p> : null}
            <div className="nav-actions">
              <button className="btn" type="submit" disabled={busy}>
                {editing ? '수정' : '등록'}
              </button>
              <button className="btn ghost" type="button" onClick={reset}>
                취소
              </button>
            </div>
            {error ? <p className="muted">{error}</p> : null}
          </form>
        ) : null}

        {isSubwayGuide ? (
          <div className="subway-line-filter">
            <button
              type="button"
              className={`subway-line-chip${subwayLine === 'all' ? ' active' : ''}`}
              onClick={() => setSubwayLine('all')}
            >
              전체
            </button>
            {(
              [
                { key: 'metro', label: '지하철·철도', lines: SUBWAY_LINES.filter((row) => !row.group) },
                { key: 'light', label: '경전철', lines: SUBWAY_LINES.filter((row) => row.group === 'light') },
                { key: 'regional', label: '광역철도', lines: SUBWAY_LINES.filter((row) => row.group === 'regional') },
              ] as const
            ).map((group) =>
              group.lines.length ? (
                <div className="subway-line-filter-group" key={group.key}>
                  <span className="subway-line-filter-label">{group.label}</span>
                  {group.lines.map((line) => (
                    <button
                      key={line.id}
                      type="button"
                      className={`subway-line-chip has-line${subwayLine === line.id ? ' active' : ''}`}
                      style={
                        {
                          '--line-color': line.color,
                          '--line-ink': lineInk(line.color),
                        } as CSSProperties
                      }
                      onClick={() => setSubwayLine(line.id)}
                    >
                      {line.label}
                    </button>
                  ))}
                </div>
              ) : null,
            )}
          </div>
        ) : null}

        {isSubwayGuide && groupedSubwayCards ? (
          groupedSubwayCards.map(({ line, spots: lineSpots }) => (
            <section className="subway-line-group" key={line.id}>
              <h3 className="subway-line-heading" style={{ '--line-color': line.color } as CSSProperties}>
                {line.label}
              </h3>
              <div className="travel-cards">{lineSpots.map((spot) => renderSpotCard(spot))}</div>
            </section>
          ))
        ) : (
          <div className="travel-cards">{filteredCards.map((spot) => renderSpotCard(spot))}</div>
        )}
      </section>
    </PageShell>
  )
}
