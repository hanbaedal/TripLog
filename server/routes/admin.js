import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { publicUser, requireSupervisor, supervisorRole } from '../auth.js'
import { User, UserSession } from '../models.js'
import { isCloudflareIp, locationNeedsCity, lookupIpLocation } from '../lib/ipLocation.js'
import { closeStaleSessions } from './visits.js'

export const adminRouter = Router()

adminRouter.use(requireSupervisor)

function publicSession(session) {
  return {
    startedAt: session.startedAt ? new Date(session.startedAt).toISOString() : '',
    lastSeenAt: session.lastSeenAt ? new Date(session.lastSeenAt).toISOString() : '',
    endedAt: session.endedAt ? new Date(session.endedAt).toISOString() : '',
    ip: String(session.ip || ''),
    location: String(session.location || ''),
  }
}

async function fillLocations(sessions) {
  const missing = [...new Set(sessions.filter((session) => session.ip && (!session.location || locationNeedsCity(session.location) || (isCloudflareIp(session.ip) && !session.location.includes('경유')))).map((session) => session.ip))]
  if (!missing.length) return
  const places = new Map()
  await Promise.all(
    missing.slice(0, 20).map(async (ip) => {
      const location = await lookupIpLocation(ip, true)
      if (location) places.set(ip, location)
    }),
  )
  if (!places.size) return
  await Promise.all(
    [...places.entries()].map(([ip, location]) =>
      UserSession.updateMany({ ip }, { $set: { location } }),
    ),
  )
  for (const session of sessions) {
    if (places.has(session.ip)) session.location = places.get(session.ip)
  }
}

adminRouter.get('/users', async (_req, res) => {
  await closeStaleSessions()
  const rows = await User.find().sort({ createdAt: -1 }).limit(500)
  const grouped = await UserSession.aggregate([
    { $match: { userId: { $in: rows.map((user) => user._id) } } },
    { $sort: { startedAt: -1 } },
    {
      $group: {
        _id: '$userId',
        sessions: {
          $push: {
            startedAt: '$startedAt',
            lastSeenAt: '$lastSeenAt',
            endedAt: '$endedAt',
            ip: '$ip',
            location: '$location',
          },
        },
        sessionCount: { $sum: 1 },
        totalMs: {
          $sum: {
            $max: [
              0,
              {
                $subtract: [
                  { $ifNull: ['$endedAt', '$lastSeenAt'] },
                  '$startedAt',
                ],
              },
            ],
          },
        },
      },
    },
    { $project: { sessions: { $slice: ['$sessions', 20] }, sessionCount: 1, totalMs: 1 } },
  ])
  const latest = grouped.map((row) => (row.sessions || [])[0]).filter(Boolean)
  await fillLocations(latest)
  const byUser = new Map(grouped.map((row) => [String(row._id), row]))
  res.json({
    users: rows.map((user) => {
      const row = byUser.get(String(user._id))
      return {
        id: String(user._id),
        email: user.email,
        name: user.name,
        phone: user.phone || '',
        role: user.role || 'user',
        createdAt: user.createdAt?.toISOString?.() ?? '',
        totalMs: Math.max(0, Number(row?.totalMs) || 0),
        sessionCount: Math.max(0, Number(row?.sessionCount) || 0),
        sessions: (row?.sessions || []).map(publicSession),
      }
    }),
  })
})

adminRouter.get('/users/:id/sessions', async (req, res) => {
  await closeStaleSessions()
  const user = await User.findById(req.params.id).select('_id')
  if (!user) {
    res.status(404).json({ error: '회원을 찾지 못했습니다.' })
    return
  }
  const rows = await UserSession.find({ userId: user._id }).sort({ startedAt: -1 }).limit(500)
  const sessions = rows.map((session) => ({
    startedAt: session.startedAt,
    lastSeenAt: session.lastSeenAt,
    endedAt: session.endedAt,
    ip: String(session.ip || ''),
    location: String(session.location || ''),
  }))
  await fillLocations(sessions)
  res.json({ sessions: sessions.map(publicSession) })
})

adminRouter.patch('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id)
  if (!user) {
    res.status(404).json({ error: '회원을 찾지 못했습니다.' })
    return
  }
  const name = String(req.body?.name ?? user.name).trim()
  const email = String(req.body?.email ?? user.email).trim().toLowerCase()
  const phone = String(req.body?.phone ?? user.phone ?? '').trim()
  const roleInput = req.body?.role
  if (name.length < 2) {
    res.status(400).json({ error: '이름은 두 글자 이상이어야 합니다.' })
    return
  }
  const emailTaken = await User.findOne({ email, _id: { $ne: user._id } })
  if (emailTaken) {
    res.status(409).json({ error: '이미 가입된 이메일입니다.' })
    return
  }
  user.name = name
  user.email = email
  user.phone = phone
  if (roleInput === 'supervisor' || roleInput === 'user') {
    user.role = roleInput
  } else {
    user.role = supervisorRole(name, email)
  }
  if (req.body?.password) {
    const password = String(req.body.password)
    if (password.length < 6) {
      res.status(400).json({ error: '비밀번호는 6자 이상이어야 합니다.' })
      return
    }
    user.passwordHash = await bcrypt.hash(password, 10)
  }
  await user.save()
  res.json({ user: publicUser(user) })
})

adminRouter.delete('/users/:id', async (req, res) => {
  if (String(req.user._id) === String(req.params.id)) {
    res.status(400).json({ error: '본인 계정은 삭제할 수 없습니다.' })
    return
  }
  const result = await User.deleteOne({ _id: req.params.id })
  if (!result.deletedCount) {
    res.status(404).json({ error: '회원을 찾지 못했습니다.' })
    return
  }
  res.json({ ok: true })
})
