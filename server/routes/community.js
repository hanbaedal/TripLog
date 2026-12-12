import { Router } from 'express'
import crypto from 'node:crypto'
import { BoardPost, GalleryCatalogRemoval, GalleryPhoto, Inquiry } from '../models.js'
import { optionalUser, requireSupervisor, requireUser } from '../auth.js'
import { parseGalleryMeta } from '../galleryMeta.js'
import {
  deleteGalleryFile,
  isDataUrl,
  isStoredUploadUrl,
  publicGallerySrc,
  readGalleryMedia,
  resolveGallerySrc,
} from '../galleryStorage.js'

function nid(prefix) {
  return `${prefix}-${crypto.randomUUID()}`
}

function toPhoto(doc) {
  return {
    id: doc.photoId,
    title: doc.title,
    src: publicGallerySrc(doc),
    city: doc.city || 'dalian',
    category: doc.category || 'sight',
    sightType: doc.sightType || undefined,
    catalog: Boolean(doc.catalog),
    ownerId: doc.ownerId ? String(doc.ownerId) : undefined,
    ownerName: doc.ownerName || '',
    at: doc.at?.toISOString?.() ?? new Date().toISOString(),
    mediaMissing: false,
  }
}

function canManageGallery(user, doc) {
  return Boolean(doc) && isSupervisor(user)
}

function toComment(row) {
  return {
    id: row.commentId,
    name: row.name,
    body: row.body,
    ownerId: row.ownerId ? String(row.ownerId) : undefined,
    at: row.at?.toISOString?.() ?? new Date().toISOString(),
  }
}

function toPost(doc) {
  return {
    id: doc.postId,
    name: doc.name,
    title: doc.title,
    body: doc.body,
    ownerId: doc.ownerId ? String(doc.ownerId) : undefined,
    at: doc.at?.toISOString?.() ?? new Date().toISOString(),
    comments: (doc.comments || []).map(toComment),
  }
}

function owns(user, ownerId) {
  return Boolean(user && ownerId && String(ownerId) === String(user._id))
}

function canManageOwned(user, ownerId) {
  return isSupervisor(user) || owns(user, ownerId)
}

function toInquiry(doc) {
  return {
    id: doc.inquiryId,
    name: doc.name,
    email: doc.email,
    message: doc.message,
    ownerId: doc.ownerId ? String(doc.ownerId) : undefined,
    at: doc.at?.toISOString?.() ?? new Date().toISOString(),
    reply: doc.reply || undefined,
    replyAt: doc.replyAt?.toISOString?.(),
  }
}

function isSupervisor(user) {
  if (!user) return false
  return user.role === 'supervisor'
}

export const galleryRouter = Router()

function isGalleryMediaAlias(src) {
  return /\/api\/gallery\/[^/?#]+\/media\/?$/i.test(String(src || '').trim())
}

galleryRouter.get('/', async (_req, res) => {
  const rows = await GalleryPhoto.find().sort({ at: 1 })
  const photos = []
  for (const doc of rows) {
    const photo = toPhoto(doc)
    const stored = String(doc.src || '').trim()
    if (!stored) continue
    if (isDataUrl(stored) || /^(https?:|\/samples\/)/i.test(stored)) {
      photo.mediaMissing = false
    } else if (isStoredUploadUrl(stored)) {
      photo.mediaMissing = !(await readGalleryMedia(doc))
    } else {
      photo.mediaMissing = true
    }
    photos.push(photo)
  }
  res.json({ photos })
})

galleryRouter.get('/:id/media', async (req, res) => {
  const doc = await GalleryPhoto.findOne({ photoId: req.params.id })
  if (!doc) {
    res.status(404).json({ error: '사진을 찾지 못했습니다.' })
    return
  }
  try {
    const media = await readGalleryMedia(doc)
    if (!media) {
      res.status(404).json({ error: '이미지 파일이 없습니다. 사진을 다시 올려 주세요.' })
      return
    }
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.type(media.contentType).send(media.buffer)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '이미지를 읽지 못했습니다.' })
  }
})

galleryRouter.post('/', requireSupervisor, async (req, res) => {
  const title = String(req.body?.title || '').trim()
  const src = String(req.body?.src || '').trim()
  const meta = parseGalleryMeta(req.body)
  const asCatalog = Boolean(req.body?.catalog) && isSupervisor(req.user)
  if (!title || !src) {
    res.status(400).json({ error: '제목과 사진이 필요합니다.' })
    return
  }
  if (!req.body?.city || !req.body?.category) {
    res.status(400).json({ error: '도시와 분류를 선택해 주세요.' })
    return
  }
  if (isDataUrl(src) && src.length > 4_500_000) {
    res.status(400).json({ error: '사진이 너무 큽니다.' })
    return
  }
  const photoId = req.body?.id ? String(req.body.id).trim() : nid('gal')
  let storedSrc
  try {
    storedSrc = await resolveGallerySrc(photoId, src)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '사진을 저장하지 못했습니다.' })
    return
  }
  const doc = await GalleryPhoto.create({
    photoId,
    ownerId: asCatalog ? null : req.user._id,
    ownerName: asCatalog ? '' : req.user.name,
    title,
    src: storedSrc,
    city: meta.city,
    category: meta.category,
    sightType: meta.sightType,
    catalog: asCatalog,
    at: new Date(),
  })
  if (asCatalog) {
    await GalleryCatalogRemoval.deleteOne({ photoId })
  }
  res.json({ photo: toPhoto(doc) })
})

galleryRouter.put('/:id', requireSupervisor, async (req, res) => {
  const title = String(req.body?.title || '').trim()
  const src = String(req.body?.src || '').trim()
  const meta = parseGalleryMeta(req.body)
  if (!title) {
    res.status(400).json({ error: '제목이 필요합니다.' })
    return
  }
  if (!req.body?.city || !req.body?.category) {
    res.status(400).json({ error: '도시와 분류를 선택해 주세요.' })
    return
  }
  if (isDataUrl(src) && src.length > 4_500_000) {
    res.status(400).json({ error: '사진이 너무 큽니다.' })
    return
  }
  const doc = await GalleryPhoto.findOne({ photoId: req.params.id })
  if (!doc || !canManageGallery(req.user, doc)) {
    res.status(404).json({ error: '사진을 찾지 못했습니다.' })
    return
  }
  if (!src && !String(doc.src || '').trim()) {
    res.status(400).json({ error: '사진이 필요합니다.' })
    return
  }
  let storedSrc = doc.src
  if (src && !isGalleryMediaAlias(src)) {
    try {
      storedSrc = await resolveGallerySrc(doc.photoId, src, doc.src)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : '사진을 저장하지 못했습니다.' })
      return
    }
  }
  doc.title = title
  doc.src = storedSrc
  doc.city = meta.city
  doc.category = meta.category
  doc.sightType = meta.sightType
  if (isSupervisor(req.user) && req.body?.catalog != null) {
    doc.catalog = Boolean(req.body.catalog)
    if (doc.catalog) {
      doc.ownerId = null
      doc.ownerName = ''
    }
  }
  await doc.save()
  res.json({ photo: toPhoto(doc) })
})

galleryRouter.delete('/:id', requireSupervisor, async (req, res) => {
  const doc = await GalleryPhoto.findOne({ photoId: req.params.id })
  if (!doc || !canManageGallery(req.user, doc)) {
    res.status(404).json({ error: '사진을 찾지 못했습니다.' })
    return
  }
  const wasCatalog = Boolean(doc.catalog)
  const photoId = doc.photoId
  await deleteGalleryFile(doc.photoId, doc.src)
  await doc.deleteOne()
  // 카탈로그는 seed·클라이언트 merge가 다시 살리지 못하게 삭제 기록
  if (wasCatalog) {
    await GalleryCatalogRemoval.updateOne(
      { photoId },
      { $set: { photoId, at: new Date() } },
      { upsert: true },
    )
  }
  res.json({ ok: true })
})

export const boardRouter = Router()

boardRouter.get('/', async (_req, res) => {
  const rows = await BoardPost.find().sort({ at: -1 }).limit(200)
  res.json({ posts: rows.map(toPost) })
})

boardRouter.post('/', requireUser, async (req, res) => {
  const title = String(req.body?.title || '').trim()
  const body = String(req.body?.body || '').trim()
  const name = String(req.user.name || '').trim()
  if (!title || !body || !name) {
    res.status(400).json({ error: '이름, 제목, 내용이 필요합니다.' })
    return
  }
  const doc = await BoardPost.create({
    postId: nid('post'),
    ownerId: req.user._id,
    name,
    title,
    body,
    at: new Date(),
  })
  res.json({ post: toPost(doc) })
})

boardRouter.put('/:id', requireUser, async (req, res) => {
  const doc = await BoardPost.findOne({ postId: req.params.id })
  if (!doc || !canManageOwned(req.user, doc.ownerId)) {
    res.status(404).json({ error: '글을 찾지 못했습니다.' })
    return
  }
  const title = String(req.body?.title || '').trim()
  const body = String(req.body?.body || '').trim()
  if (!title || !body) {
    res.status(400).json({ error: '제목과 내용이 필요합니다.' })
    return
  }
  doc.title = title
  doc.body = body
  await doc.save()
  res.json({ post: toPost(doc) })
})

boardRouter.delete('/:id', requireUser, async (req, res) => {
  const doc = await BoardPost.findOne({ postId: req.params.id })
  if (!doc || !canManageOwned(req.user, doc.ownerId)) {
    res.status(404).json({ error: '글을 찾지 못했습니다.' })
    return
  }
  await doc.deleteOne()
  res.json({ ok: true })
})

boardRouter.post('/:id/comments', requireUser, async (req, res) => {
  const body = String(req.body?.body || '').trim()
  if (!body) {
    res.status(400).json({ error: '댓글을 적어 주세요.' })
    return
  }
  const doc = await BoardPost.findOne({ postId: req.params.id })
  if (!doc) {
    res.status(404).json({ error: '글을 찾지 못했습니다.' })
    return
  }
  doc.comments = doc.comments || []
  doc.comments.push({
    commentId: nid('cmt'),
    ownerId: req.user._id,
    name: req.user.name,
    body,
    at: new Date(),
  })
  await doc.save()
  res.json({ post: toPost(doc) })
})

boardRouter.put('/:id/comments/:commentId', requireUser, async (req, res) => {
  const body = String(req.body?.body || '').trim()
  if (!body) {
    res.status(400).json({ error: '댓글을 적어 주세요.' })
    return
  }
  const doc = await BoardPost.findOne({ postId: req.params.id })
  const comment = doc?.comments?.find((row) => row.commentId === req.params.commentId)
  if (!doc || !comment || !canManageOwned(req.user, comment.ownerId)) {
    res.status(404).json({ error: '댓글을 찾지 못했습니다.' })
    return
  }
  comment.body = body
  await doc.save()
  res.json({ post: toPost(doc) })
})

boardRouter.delete('/:id/comments/:commentId', requireUser, async (req, res) => {
  const doc = await BoardPost.findOne({ postId: req.params.id })
  const comment = doc?.comments?.find((row) => row.commentId === req.params.commentId)
  if (!doc || !comment || !canManageOwned(req.user, comment.ownerId)) {
    res.status(404).json({ error: '댓글을 찾지 못했습니다.' })
    return
  }
  doc.comments = doc.comments.filter((row) => row.commentId !== req.params.commentId)
  await doc.save()
  res.json({ post: toPost(doc) })
})

export const inquiryRouter = Router()

inquiryRouter.get('/', optionalUser, async (req, res) => {
  if (isSupervisor(req.user)) {
    const rows = await Inquiry.find().sort({ at: -1 }).limit(300)
    res.json({ inquiries: rows.map(toInquiry) })
    return
  }
  if (req.user) {
    const rows = await Inquiry.find({ ownerId: req.user._id }).sort({ at: -1 })
    res.json({ inquiries: rows.map(toInquiry) })
    return
  }
  const ids = String(req.query.ids || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 40)
  if (!ids.length) {
    res.json({ inquiries: [] })
    return
  }
  const rows = await Inquiry.find({ inquiryId: { $in: ids } }).sort({ at: -1 })
  res.json({ inquiries: rows.map(toInquiry) })
})

inquiryRouter.post('/', requireUser, async (req, res) => {
  const name = String(req.user?.name || req.body?.name || '').trim()
  const email = String(req.user?.email || req.body?.email || '').trim()
  const message = String(req.body?.message || '').trim()
  if (!name || !email || !message) {
    res.status(400).json({ error: '이름, 이메일, 문의 내용이 필요합니다.' })
    return
  }
  const doc = await Inquiry.create({
    inquiryId: nid('inq'),
    ownerId: req.user?._id || null,
    name,
    email,
    message,
    at: new Date(),
  })
  res.json({ inquiry: toInquiry(doc) })
})

inquiryRouter.patch('/:id/reply', requireSupervisor, async (req, res) => {
  const reply = String(req.body?.reply || '').trim()
  if (!reply) {
    res.status(400).json({ error: '답변을 적어 주세요.' })
    return
  }
  const doc = await Inquiry.findOne({ inquiryId: req.params.id })
  if (!doc) {
    res.status(404).json({ error: '문의를 찾지 못했습니다.' })
    return
  }
  doc.reply = reply
  doc.replyAt = new Date()
  await doc.save()
  res.json({ inquiry: toInquiry(doc) })
})

inquiryRouter.put('/:id', requireSupervisor, async (req, res) => {
  const doc = await Inquiry.findOne({ inquiryId: req.params.id })
  if (!doc) {
    res.status(404).json({ error: '문의를 찾지 못했습니다.' })
    return
  }
  const name = String(req.body?.name || doc.name).trim()
  const email = String(req.body?.email || doc.email).trim()
  const message = String(req.body?.message || '').trim()
  const reply = String(req.body?.reply ?? doc.reply ?? '').trim()
  if (!name || !email || !message) {
    res.status(400).json({ error: '이름, 이메일, 문의 내용이 필요합니다.' })
    return
  }
  doc.name = name
  doc.email = email
  doc.message = message
  doc.reply = reply
  if (reply && !doc.replyAt) doc.replyAt = new Date()
  if (!reply) doc.replyAt = undefined
  await doc.save()
  res.json({ inquiry: toInquiry(doc) })
})

inquiryRouter.delete('/:id', requireSupervisor, async (req, res) => {
  const result = await Inquiry.deleteOne({ inquiryId: req.params.id })
  if (!result.deletedCount) {
    res.status(404).json({ error: '문의를 찾지 못했습니다.' })
    return
  }
  res.json({ ok: true })
})
