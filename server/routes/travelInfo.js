import { Router } from 'express'
import crypto from 'node:crypto'
import { GalleryPhoto, TravelCatalogRemoval, TravelInfo, TravelSpot } from '../models.js'
import { requireUser, isSupervisorUser } from '../auth.js'
import { FOOD_PHOTOS, GALLERY_PHOTOS, cityGalleryId } from '../../src/data/galleryCatalog.js'
import { KR_GALLERY_PHOTOS } from '../../src/data/krGalleryCatalog.js'
import { KR_SPOT_GALLERY_PHOTOS } from '../../src/data/krSpotGalleryCatalog.js'
import { KR_SUBWAY_GALLERY_PHOTOS } from '../../src/data/krSubwayGalleryCatalog.js'
import { CN_FAMOUS_GALLERY_PHOTOS, CN_FAMOUS_INFO, CN_FAMOUS_SPOTS } from '../../src/data/cnFamousCatalog.js'
import { CN_CITY_SPOT_GALLERY_PHOTOS } from '../../src/data/cnCitySpotGallery.js'
import { TRAVEL_INFO_CATALOG } from '../../src/data/travelInfoCatalog.js'
import { TRAVEL_SPOT_CATALOG } from '../../src/data/travelSpotCatalog.js'
import { KR_TRAVEL_INFO_CATALOG } from '../../src/data/krTravelInfoCatalog.js'
import { KR_TRAVEL_SPOT_CATALOG } from '../../src/data/krTravelSpotCatalog.js'
import { KR_SUBWAY_TRAVEL_INFO, KR_SUBWAY_SPOT_CATALOG } from '../../src/data/krSubwayTravelCatalog.js'
import { spotBelongsToPlace } from '../../src/data/krAttractionCities.js'
import { enrichSpotFields } from '../lib/spotEnrich.js'

export const travelInfoRouter = Router()

function nid(prefix) {
  return `${prefix}-${crypto.randomUUID()}`
}

function infoMarket(infoId) {
  return String(infoId || '').startsWith('info-kr-') ? 'kr' : 'cn'
}

function marketOf(doc) {
  if (doc?.market === 'kr' || doc?.market === 'cn') return doc.market
  return infoMarket(doc?.infoId)
}

function toInfo(doc) {
  const market = marketOf(doc)
  return {
    id: doc.infoId,
    place: doc.place,
    title: doc.title,
    body: doc.body,
    photoId: doc.photoId || '',
    src: doc.src || '',
    sort: doc.sort,
    catalog: Boolean(doc.catalog),
    market,
    spotCount: doc.spotCount,
    ownerId: doc.ownerId ? String(doc.ownerId) : undefined,
    ownerName: doc.ownerName || '',
    at: doc.at?.toISOString?.() ?? new Date().toISOString(),
  }
}

function toSpot(doc, market) {
  return {
    id: doc.spotId,
    cityId: doc.cityId,
    name: doc.name,
    nameZh: doc.nameZh || '',
    addressZh: doc.addressZh || '',
    body: doc.body,
    tip: doc.tip || '',
    subwayLine: doc.subwayLine || '',
    subwayStation: doc.subwayStation || '',
    subwayRegion: doc.subwayRegion || '',
    subwayExit: doc.subwayExit || '',
    walkMin: doc.walkMin ?? undefined,
    photoId: doc.photoId || '',
    src: doc.src || '',
    sort: doc.sort,
    catalog: Boolean(doc.catalog),
    market: market === 'kr' || market === 'cn' ? market : infoMarket(doc.cityId),
    ownerId: doc.ownerId ? String(doc.ownerId) : undefined,
    ownerName: doc.ownerName || '',
    at: doc.at?.toISOString?.() ?? new Date().toISOString(),
  }
}

function canManage(user, doc) {
  if (!user || !doc) return false
  if (isSupervisorUser(user)) return true
  if (doc.catalog) return false
  return Boolean(doc.ownerId && String(doc.ownerId) === String(user._id))
}

const CATALOG_PHOTOS = [
  ...GALLERY_PHOTOS,
  ...FOOD_PHOTOS,
  ...KR_GALLERY_PHOTOS,
  ...KR_SPOT_GALLERY_PHOTOS,
  ...KR_SUBWAY_GALLERY_PHOTOS,
  ...CN_FAMOUS_GALLERY_PHOTOS,
  ...CN_CITY_SPOT_GALLERY_PHOTOS,
]

async function removedCatalogIds(kind) {
  const rows = await TravelCatalogRemoval.find({ kind }, { catalogId: 1 }).lean()
  return rows.map((row) => row.catalogId)
}

async function rememberCatalogRemoval(kind, catalogId) {
  await TravelCatalogRemoval.updateOne(
    { kind, catalogId },
    { $set: { kind, catalogId, at: new Date() } },
    { upsert: true },
  )
}

async function resolvePhotoRef(photoId, fallbackPhotoId) {
  const id = String(photoId || fallbackPhotoId || '').trim()
  if (!id) return null
  const photo = await GalleryPhoto.findOne({ photoId: id })
  if (photo?.src) return { photoId: id, src: photo.src }
  const catalog = CATALOG_PHOTOS.find((row) => row.id === id)
  if (!catalog?.src) return null
  return { photoId: id, src: catalog.src }
}

async function upsertInfoRow(row) {
  const photoId = row.photoId || cityGalleryId(row.id)
  await TravelInfo.updateOne(
    { infoId: row.id },
    {
      $set: {
        place: row.place,
        title: row.title,
        spotCount: row.spotCount,
        market: row.market === 'kr' || String(row.id || '').startsWith('info-kr-') ? 'kr' : 'cn',
      },
      $setOnInsert: {
        infoId: row.id,
        body: row.body,
        photoId,
        src: row.src || '',
        sort: row.sort,
        catalog: true,
        ownerName: '',
        at: new Date(),
      },
    },
    { upsert: true },
  )
}

async function upsertSpotRow(row) {
  const cityPhotoId = row.photoId || cityGalleryId(row.cityId)
  const $set = {
    name: row.name,
    body: row.body,
    tip: row.tip || '',
    sort: row.sort,
    photoId: cityPhotoId,
    src: row.src || '',
  }
  if (row.subwayLine) $set.subwayLine = row.subwayLine
  if (row.subwayStation) $set.subwayStation = row.subwayStation
  if (row.subwayRegion) $set.subwayRegion = row.subwayRegion
  if (row.subwayExit) $set.subwayExit = row.subwayExit
  if (row.walkMin != null) $set.walkMin = row.walkMin
  if (Array.isArray(row.cityIds)) $set.cityIds = row.cityIds
  await TravelSpot.updateOne(
    { spotId: row.id },
    {
      $set,
      $setOnInsert: {
        spotId: row.id,
        cityId: row.cityId,
        nameZh: row.nameZh || '',
        addressZh: row.addressZh || '',
        src: row.src || '',
        catalog: true,
        ownerName: '',
        at: new Date(),
      },
    },
    { upsert: true },
  )
}

export async function seedTravelInfo() {
  const removedInfo = new Set(await removedCatalogIds('info'))
  const removedSpot = new Set(await removedCatalogIds('spot'))
  for (const row of TRAVEL_INFO_CATALOG) {
    if (!removedInfo.has(row.id)) await upsertInfoRow(row)
  }
  for (const row of CN_FAMOUS_INFO) {
    if (!removedInfo.has(row.id)) await upsertInfoRow(row)
  }
  for (const row of KR_TRAVEL_INFO_CATALOG) {
    if (!removedInfo.has(row.id)) await upsertInfoRow(row)
  }
  if (!removedInfo.has(KR_SUBWAY_TRAVEL_INFO.id)) await upsertInfoRow(KR_SUBWAY_TRAVEL_INFO)
  for (const row of TRAVEL_SPOT_CATALOG) {
    if (!removedSpot.has(row.id)) await upsertSpotRow(row)
  }
  for (const row of CN_FAMOUS_SPOTS) {
    if (!removedSpot.has(row.id)) await upsertSpotRow(row)
  }
  for (const row of KR_TRAVEL_SPOT_CATALOG) {
    if (!removedSpot.has(row.id)) await upsertSpotRow(row)
  }
  for (const row of KR_SUBWAY_SPOT_CATALOG) {
    if (!removedSpot.has(row.id)) await upsertSpotRow(row)
  }
}

travelInfoRouter.get('/', async (_req, res) => {
  const rows = await TravelInfo.find().sort({ sort: 1, at: -1 })
  res.json({ items: rows.map(toInfo), removedIds: await removedCatalogIds('info') })
})

travelInfoRouter.post('/spots/enrich', requireUser, async (req, res) => {
  const name = String(req.body?.name || '').trim()
  const cityId = String(req.body?.cityId || '').trim()
  const hint = String(req.body?.hint || '').trim()
  const translateOnly = req.body?.translateOnly === true
  if (!name || !cityId) {
    res.status(400).json({ error: '이름과 도시가 필요합니다.' })
    return
  }
  const city = await TravelInfo.findOne({ infoId: cityId }).select('infoId market')
  if (marketOf(city || { infoId: cityId }) !== 'cn') {
    res.status(400).json({ error: '중국 여행지 관광지만 자동 번역·주소를 지원합니다.' })
    return
  }
  const result = await enrichSpotFields({ name, cityId, hint, translateOnly })
  res.json(result)
})

/** 3단계: 카탈로그 관광지 중문·주소 일괄 보완 (슈퍼바이저) */
travelInfoRouter.post('/spots/enrich-catalog', requireUser, async (req, res) => {
  if (!isSupervisorUser(req.user)) {
    res.status(403).json({ error: '권한이 없습니다.' })
    return
  }
  const cityId = String(req.body?.cityId || '').trim()
  const query = { catalog: true }
  if (cityId) query.cityId = cityId
  const rows = await TravelSpot.find(query)
  let updated = 0
  const errors = []
  for (const doc of rows) {
    if (infoMarket(doc.cityId) !== 'cn') continue
    if (doc.nameZh?.trim() && doc.addressZh?.trim()) continue
    try {
      const out = await enrichSpotFields({ name: doc.name, cityId: doc.cityId, hint: '' })
      let touched = false
      if (out.nameZh && !doc.nameZh?.trim()) {
        doc.nameZh = out.nameZh
        touched = true
      }
      if (out.addressZh && !doc.addressZh?.trim()) {
        doc.addressZh = out.addressZh
        touched = true
      }
      if (out.nameZh && doc.addressZh?.trim() === '' && out.addressZh) {
        doc.addressZh = out.addressZh
        touched = true
      }
      if (touched) {
        await doc.save()
        updated += 1
      }
    } catch (err) {
      errors.push({ id: doc.spotId, message: err instanceof Error ? err.message : 'failed' })
    }
  }
  res.json({ updated, total: rows.length, errors })
})

travelInfoRouter.get('/:cityId/spots', async (req, res) => {
  const city = await TravelInfo.findOne({ infoId: req.params.cityId }).select('infoId market')
  const market = marketOf(city || { infoId: req.params.cityId })
  const rows = await TravelSpot.find({
    $or: [{ cityId: req.params.cityId }, { cityIds: req.params.cityId }],
  }).sort({ sort: 1, at: -1 })
  const removedIds = (await removedCatalogIds('spot')).filter((id) => {
    const seed = [...TRAVEL_SPOT_CATALOG, ...CN_FAMOUS_SPOTS, ...KR_TRAVEL_SPOT_CATALOG, ...KR_SUBWAY_SPOT_CATALOG].find((row) => row.id === id)
    return !seed || seed.cityId === req.params.cityId || spotBelongsToPlace(seed, req.params.cityId) || (Array.isArray(seed.cityIds) && seed.cityIds.includes(req.params.cityId))
  })
  res.json({ spots: rows.map((row) => toSpot(row, market)), removedIds })
})

travelInfoRouter.post('/:cityId/spots', requireUser, async (req, res) => {
  const cityId = String(req.params.cityId || '').trim()
  const name = String(req.body?.name || '').trim()
  const nameZh = String(req.body?.nameZh || '').trim()
  const addressZh = String(req.body?.addressZh || '').trim()
  const body = String(req.body?.body || '').trim()
  const tip = String(req.body?.tip || '').trim()
  const photo = await resolvePhotoRef(req.body?.photoId, cityGalleryId(cityId))
  if (!cityId || !name || !body || !photo) {
    res.status(400).json({ error: '이름, 설명이 필요합니다.' })
    return
  }
  const doc = await TravelSpot.create({
    spotId: nid('spot'),
    cityId,
    name,
    nameZh,
    addressZh,
    body,
    tip,
    photoId: photo.photoId,
    src: '',
    sort: Number(req.body?.sort) || 80,
    catalog: false,
    ownerId: req.user._id,
    ownerName: req.user.name,
    at: new Date(),
  })
  const city = await TravelInfo.findOne({ infoId: cityId }).select('infoId market')
  res.json({ spot: toSpot(doc, marketOf(city || { infoId: cityId })) })
})

travelInfoRouter.put('/spots/:id', requireUser, async (req, res) => {
  const doc = await TravelSpot.findOne({ spotId: req.params.id })
  if (!doc || !canManage(req.user, doc)) {
    res.status(404).json({ error: '관광지를 찾지 못했거나 권한이 없습니다.' })
    return
  }
  const name = String(req.body?.name || '').trim()
  const nameZh = String(req.body?.nameZh || '').trim()
  const addressZh = String(req.body?.addressZh || '').trim()
  const body = String(req.body?.body || '').trim()
  const tip = String(req.body?.tip || '').trim()
  const photo = await resolvePhotoRef(req.body?.photoId, cityGalleryId(doc.cityId))
  if (!name || !body || !photo) {
    res.status(400).json({ error: '이름, 설명이 필요합니다.' })
    return
  }
  doc.name = name
  doc.nameZh = nameZh
  doc.addressZh = addressZh
  doc.body = body
  doc.tip = tip
  doc.photoId = photo.photoId
  doc.src = ''
  if (req.body?.sort != null) doc.sort = Number(req.body.sort) || doc.sort
  await doc.save()
  res.json({ spot: toSpot(doc) })
})

travelInfoRouter.delete('/spots/:id', requireUser, async (req, res) => {
  const doc = await TravelSpot.findOne({ spotId: req.params.id })
  if (!doc || !canManage(req.user, doc)) {
    res.status(404).json({ error: '관광지를 찾지 못했거나 권한이 없습니다.' })
    return
  }
  if (doc.catalog) await rememberCatalogRemoval('spot', doc.spotId)
  await doc.deleteOne()
  res.json({ ok: true })
})

travelInfoRouter.post('/', requireUser, async (req, res) => {
  const place = String(req.body?.place || '').trim()
  const title = String(req.body?.title || place).trim()
  const body = String(req.body?.body || '').trim()
  const photo = await resolvePhotoRef(req.body?.photoId, cityGalleryId(req.body?.id || ''))
  if (!place || !title || !body || !photo) {
    res.status(400).json({ error: '도시, 제목, 설명, 갤러리 사진이 필요합니다.' })
    return
  }
  const doc = await TravelInfo.create({
    infoId: nid('info'),
    place,
    title,
    body,
    photoId: photo.photoId,
    src: photo.src,
    sort: Number(req.body?.sort) || 80,
    catalog: false,
    market: req.body?.market === 'kr' ? 'kr' : 'cn',
    ownerId: req.user._id,
    ownerName: req.user.name,
    at: new Date(),
  })
  res.json({ item: toInfo(doc) })
})

travelInfoRouter.put('/:id', requireUser, async (req, res) => {
  const doc = await TravelInfo.findOne({ infoId: req.params.id })
  if (!doc || !canManage(req.user, doc)) {
    res.status(404).json({ error: '글을 찾지 못했거나 권한이 없습니다.' })
    return
  }
  const place = String(req.body?.place || '').trim()
  const title = String(req.body?.title || place).trim()
  const body = String(req.body?.body || '').trim()
  const photo = await resolvePhotoRef(req.body?.photoId, doc.photoId || cityGalleryId(doc.infoId))
  if (!place || !title || !body || !photo) {
    res.status(400).json({ error: '도시, 제목, 설명, 갤러리 사진이 필요합니다.' })
    return
  }
  doc.place = place
  doc.title = title
  doc.body = body
  doc.photoId = photo.photoId
  doc.src = photo.src
  if (req.body?.sort != null) doc.sort = Number(req.body.sort) || doc.sort
  if (req.body?.market === 'kr' || req.body?.market === 'cn') doc.market = req.body.market
  await doc.save()
  res.json({ item: toInfo(doc) })
})

travelInfoRouter.delete('/:id', requireUser, async (req, res) => {
  const doc = await TravelInfo.findOne({ infoId: req.params.id })
  if (!doc || !canManage(req.user, doc)) {
    res.status(404).json({ error: '글을 찾지 못했거나 권한이 없습니다.' })
    return
  }
  if (doc.catalog) {
    await rememberCatalogRemoval('info', doc.infoId)
    const spots = await TravelSpot.find({ cityId: doc.infoId, catalog: true }, { spotId: 1 }).lean()
    for (const spot of spots) await rememberCatalogRemoval('spot', spot.spotId)
  }
  await TravelSpot.deleteMany({ cityId: doc.infoId })
  await doc.deleteOne()
  res.json({ ok: true })
})
