import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { Sample, Trip } from '../models.js'
import { requireUser } from '../auth.js'

export const tripsRouter = Router()

tripsRouter.get('/shared/:shareId', async (req, res) => {
  const shareId = String(req.params.shareId || '').trim()
  if (!shareId) {
    res.status(400).json({ error: '공유 주소가 필요합니다.' })
    return
  }
  const doc = await Trip.findOne({ shareId })
  if (!doc) {
    res.status(404).json({ error: '공유된 여행을 찾지 못했습니다.' })
    return
  }
  res.json({ trip: toTrip(doc, false) })
})

tripsRouter.use(requireUser)

function moneyOf(value) {
  const n = Math.round(Number(value) || 0)
  return n > 0 ? n : 0
}

function flightFareOf(raw) {
  if (!raw || typeof raw !== 'object') return undefined
  const fare = {
    budget: moneyOf(raw.budget),
    purchase1: moneyOf(raw.purchase1),
    purchase2: moneyOf(raw.purchase2),
    purchase3: moneyOf(raw.purchase3),
  }
  return fare.budget || fare.purchase1 || fare.purchase2 || fare.purchase3 ? fare : undefined
}

function privateInfoOf(raw) {
  const info = raw || {}
  return {
    passportName: String(info.passportName || ''),
    passportNo: String(info.passportNo || ''),
    passportExpiry: String(info.passportExpiry || ''),
    birthDate: String(info.birthDate || ''),
    nationality: String(info.nationality || ''),
    emergencyContact: String(info.emergencyContact || ''),
  }
}

function toTrip(doc, includePrivate = true) {
  return {
    id: doc.tripId,
    title: doc.title,
    destination: doc.destination,
    startDate: doc.startDate,
    endDate: doc.endDate,
    adults: Math.max(1, Number(doc.adults) || 2),
    children: Math.max(0, Number(doc.children) || 0),
    infants: Math.max(0, Number(doc.infants) || 0),
    privateInfo: includePrivate ? privateInfoOf(doc.privateInfo) : undefined,
    items: doc.items || [],
    savedByUser: typeof doc.savedByUser === 'boolean' ? doc.savedByUser : undefined,
    publishedSampleId: doc.publishedSampleId || undefined,
    shareId: doc.shareId || undefined,
    coverPhotoId: doc.coverPhotoId || undefined,
    notes: doc.notes || undefined,
    setupTransport: ['car', 'subway', 'bus', 'train', 'flight'].includes(doc.setupTransport)
      ? doc.setupTransport
      : undefined,
    flightFare: flightFareOf(doc.flightFare),
    market: doc.market === 'kr' ? 'kr' : 'cn',
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  }
}

tripsRouter.get('/', async (req, res) => {
  const rows = await Trip.find({ ownerId: req.user._id }).sort({ updatedAt: -1 })
  res.json({ trips: rows.map(toTrip) })
})

tripsRouter.post('/:id/share', async (req, res) => {
  const doc = await Trip.findOne({ ownerId: req.user._id, tripId: req.params.id })
  if (!doc) {
    res.status(404).json({ error: '여행을 먼저 저장해 주세요.' })
    return
  }
  if (!doc.shareId) {
    doc.shareId = `share-${randomUUID()}`
    await doc.save()
  }
  res.json({ shareId: doc.shareId, trip: toTrip(doc) })
})

tripsRouter.put('/:id', async (req, res) => {
  const tripId = req.params.id
  const body = req.body || {}
  if (!body.startDate || !body.endDate) {
    res.status(400).json({ error: '여행 날짜가 필요합니다.' })
    return
  }
  const existing = await Trip.findOne({ ownerId: req.user._id, tripId })
  const privateInfo =
    body.privateInfo == null ? privateInfoOf(existing?.privateInfo) : privateInfoOf(body.privateInfo)
  const doc = await Trip.findOneAndUpdate(
    { ownerId: req.user._id, tripId },
    {
      ownerId: req.user._id,
      tripId,
      title: body.title ?? '새로운 여행',
      destination: body.destination ?? '',
      startDate: body.startDate,
      endDate: body.endDate,
      adults: Math.max(1, Number(body.adults) || 2),
      children: Math.max(0, Number(body.children) || 0),
      infants: Math.max(0, Number(body.infants) || 0),
      privateInfo,
      items: Array.isArray(body.items) ? body.items : [],
      savedByUser: body.savedByUser === true,
      publishedSampleId: String(body.publishedSampleId || ''),
      market: body.market === 'kr' ? 'kr' : 'cn',
      coverPhotoId: String(body.coverPhotoId || ''),
      notes: String(body.notes || ''),
      setupTransport: ['car', 'subway', 'bus', 'train', 'flight'].includes(body.setupTransport)
        ? body.setupTransport
        : '',
      flightFare: flightFareOf(body.flightFare) || undefined,
      updatedAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
  res.json({ trip: toTrip(doc) })
})

tripsRouter.delete('/:id', async (req, res) => {
  const existing = await Trip.findOne({ ownerId: req.user._id, tripId: req.params.id })
  if (existing?.publishedSampleId) {
    await Sample.deleteOne({ sampleId: existing.publishedSampleId, ownerId: String(req.user._id) })
  }
  await Trip.deleteOne({ ownerId: req.user._id, tripId: req.params.id })
  const rows = await Trip.find({ ownerId: req.user._id }).sort({ updatedAt: -1 })
  res.json({ trips: rows.map(toTrip) })
})
