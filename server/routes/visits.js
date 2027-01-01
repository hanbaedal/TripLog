import { Router } from 'express'
import { optionalUser, requireSupervisor, requireUser } from '../auth.js'
import { User, UserSession, Visit } from '../models.js'
import { lookupIpLocation } from '../lib/ipLocation.js'

export const visitsRouter = Router()

const VIEW_LABEL = {
  home: '홈',
  samples: '추천 일정',
  trips: '내 여행',
  planner: '플래너',
  guide: '안내서',
  info: '여행 정보',
  infoPlace: '여행지',
  subway: '전철타고',
  gallery: '갤러리',
  catalog: '카탈로그',
  galleryWrite: '사진 올리기',
  board: '자유게시판',
  inquiry: '문의사항',
  manual: '사용자메뉴얼',
  sitemap: '사이트맵',
  profile: '내정보',
  taxonomyCity: '도시 분류',
  taxonomyCategory: '일정 분류',
  taxonomySightType: '관광 유형',
  taxonomyFoodType: '음식 종류',
  usersAdmin: '회원 관리',
  visitStats: '방문통계',
}

function dayKey(d = new Date()) {
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
}

function dayKeyDaysAgo(days) {
  return dayKey(new Date(Date.now() - days * 86_400_000))
}

function fillDayRange(days) {
  const out = []
  for (let i = days - 1; i >= 0; i -= 1) out.push(dayKeyDaysAgo(i))
  return out
}

function sanitizeVisitorId(raw) {
  const id = String(raw || '').trim().slice(0, 64)
  return /^[a-zA-Z0-9_-]{8,64}$/.test(id) ? id : ''
}

async function sumDailyGuestUv(sinceDayInclusive) {
  const rows = await Visit.aggregate([
    {
      $match: {
        day: { $gte: sinceDayInclusive },
        userId: null,
        visitorId: { $nin: [null, ''] },
      },
    },
    { $group: { _id: { day: '$day', visitorId: '$visitorId' } } },
    { $group: { _id: '$_id.day', uv: { $sum: 1 } } },
    { $group: { _id: null, n: { $sum: '$uv' } } },
  ])
  return rows[0]?.n || 0
}

async function dailyGuestUvMap(sinceDayInclusive) {
  const rows = await Visit.aggregate([
    {
      $match: {
        day: { $gte: sinceDayInclusive },
        userId: null,
        visitorId: { $nin: [null, ''] },
      },
    },
    { $group: { _id: { day: '$day', visitorId: '$visitorId' } } },
    { $group: { _id: '$_id.day', uv: { $sum: 1 } } },
  ])
  return new Map(rows.map((row) => [row._id, row.uv]))
}

const STALE_MS = 5 * 60 * 1000

function normalizeIp(raw) {
  let ip = String(raw || '').trim()
  if (ip.startsWith('::ffff:')) ip = ip.slice(7)
  return ip.slice(0, 64)
}

function clientIp(req) {
  const connecting = normalizeIp(req.get('cf-connecting-ip') || req.get('true-client-ip') || '')
  if (connecting) return connecting
  return normalizeIp(req.ip || req.socket?.remoteAddress || '')
}

async function rememberLocation(session, ip) {
  if (!session || !ip) return
  const location = await lookupIpLocation(ip, true)
  if (!location || session.location === location) return
  session.location = location
  await session.save()
}

export async function closeStaleSessions() {
  const staleBefore = new Date(Date.now() - STALE_MS)
  const rows = await UserSession.find({ endedAt: null, lastSeenAt: { $lt: staleBefore } }).limit(500)
  await Promise.all(
    rows.map(async (row) => {
      row.endedAt = row.lastSeenAt
      await row.save()
    }),
  )
}

async function openSession(userId, ip) {
  const now = new Date()
  const open = await UserSession.findOne({ userId, endedAt: null }).sort({ startedAt: -1 })
  if (open && now.getTime() - open.lastSeenAt.getTime() <= STALE_MS) {
    open.lastSeenAt = now
    if (ip && open.ip !== ip) open.location = ''
    if (ip) open.ip = ip
    await open.save()
    void rememberLocation(open, ip || open.ip)
    return open
  }
  if (open) {
    open.endedAt = open.lastSeenAt
    await open.save()
  }
  const created = await UserSession.create({ userId, startedAt: now, lastSeenAt: now, endedAt: null, ip })
  void rememberLocation(created, ip)
  return created
}

visitsRouter.post('/session/start', requireUser, async (req, res) => {
  await openSession(req.user._id, clientIp(req))
  res.json({ ok: true })
})

visitsRouter.post('/session/ping', requireUser, async (req, res) => {
  await openSession(req.user._id, clientIp(req))
  res.json({ ok: true })
})

visitsRouter.post('/session/leave', requireUser, async (req, res) => {
  const open = await UserSession.findOne({ userId: req.user._id, endedAt: null }).sort({ startedAt: -1 })
  if (open) {
    const now = new Date()
    open.lastSeenAt = now
    open.endedAt = now
    const ip = clientIp(req)
    if (ip) open.ip = ip
    await open.save()
    void rememberLocation(open, ip || open.ip)
  }
  res.json({ ok: true })
})

visitsRouter.post('/', optionalUser, async (req, res) => {
  const view = String(req.body?.view || '').trim().slice(0, 64)
  if (!view) {
    res.status(400).json({ error: 'view가 필요합니다.' })
    return
  }
  const marketRaw = String(req.body?.market || '').trim()
  const market = marketRaw === 'kr' || marketRaw === 'cn' ? marketRaw : ''
  const path = String(req.body?.path || '').trim().slice(0, 200)
  const visitorId = sanitizeVisitorId(req.body?.visitorId)
  await Visit.create({
    view,
    market,
    path,
    visitorId,
    userId: req.user?._id || null,
    role: req.user ? (req.user.role === 'supervisor' ? 'supervisor' : 'user') : 'guest',
    day: dayKey(),
  })
  res.status(201).json({ ok: true })
})

visitsRouter.get('/stats', requireSupervisor, async (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30))
  const today = dayKey()
  const sinceDay = dayKeyDaysAgo(days - 1)
  const match = { day: { $gte: sinceDay } }
  const roleStages = [
    {
      $lookup: {
        from: User.collection.name,
        localField: 'userId',
        foreignField: '_id',
        as: 'visitUser',
      },
    },
    {
      $addFields: {
        visitRole: {
          $switch: {
            branches: [
              { case: { $eq: ['$userId', null] }, then: 'guest' },
              { case: { $eq: ['$role', 'supervisor'] }, then: 'supervisor' },
              { case: { $eq: ['$role', 'user'] }, then: 'user' },
              {
                case: { $eq: [{ $arrayElemAt: ['$visitUser.role', 0] }, 'supervisor'] },
                then: 'supervisor',
              },
            ],
            default: 'user',
          },
        },
      },
    },
  ]

  const [
    total,
    todayPv,
    loggedIn,
    byDayRaw,
    byView,
    byMarket,
    byPath,
    todayUvRow,
    uv7d,
    uv30d,
    allTimePv,
    allTimeUv,
    loggedInAll,
  ] = await Promise.all([
    Visit.countDocuments(match),
    Visit.countDocuments({ day: today }),
    Visit.countDocuments({ ...match, userId: { $ne: null } }),
    Visit.aggregate([
      { $match: match },
      ...roleStages,
      {
        $group: {
          _id: '$day',
          count: { $sum: 1 },
          guest: { $sum: { $cond: [{ $eq: ['$visitRole', 'guest'] }, 1, 0] } },
          member: { $sum: { $cond: [{ $eq: ['$visitRole', 'user'] }, 1, 0] } },
          supervisor: { $sum: { $cond: [{ $eq: ['$visitRole', 'supervisor'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Visit.aggregate([
      { $match: match },
      { $group: { _id: '$view', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 30 },
    ]),
    Visit.aggregate([
      { $match: match },
      { $group: { _id: '$market', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Visit.aggregate([
      { $match: { ...match, path: { $nin: [null, ''] } } },
      { $group: { _id: '$path', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]),
    Visit.aggregate([
      {
        $match: {
          day: today,
          userId: null,
          visitorId: { $nin: [null, ''] },
        },
      },
      { $group: { _id: '$visitorId' } },
      { $count: 'n' },
    ]),
    sumDailyGuestUv(dayKeyDaysAgo(6)),
    sumDailyGuestUv(dayKeyDaysAgo(29)),
    Visit.countDocuments({}),
    sumDailyGuestUv('1970-01-01'),
    Visit.countDocuments({ userId: { $ne: null } }),
  ])

  const uvByDay = await dailyGuestUvMap(sinceDay)
  const byDayMap = new Map(
    byDayRaw.map((row) => [
      row._id,
      {
        day: row._id,
        count: row.count,
        guest: row.guest,
        member: row.member,
        supervisor: row.supervisor,
        loggedIn: (row.member || 0) + (row.supervisor || 0),
        uv: uvByDay.get(row._id) || 0,
      },
    ]),
  )
  const byDay = fillDayRange(days).map((day) => {
    const row = byDayMap.get(day)
    return row || { day, count: 0, guest: 0, member: 0, supervisor: 0, loggedIn: 0, uv: 0 }
  })

  res.json({
    days,
    total,
    today: todayPv,
    loggedIn,
    guest: Math.max(0, total - loggedIn),
    member: byDay.reduce((sum, row) => sum + (row.member || 0), 0),
    supervisor: byDay.reduce((sum, row) => sum + (row.supervisor || 0), 0),
    todayUv: todayUvRow[0]?.n || 0,
    uv7d,
    uv30d,
    allTimePv,
    allTimeUv,
    loggedInAll,
    byDay,
    byView: byView.map((row) => ({
      view: row._id,
      label: VIEW_LABEL[row._id] || row._id,
      count: row.count,
    })),
    byMarket: byMarket.map((row) => ({
      market: row._id || 'unknown',
      label: row._id === 'kr' ? '국내여행' : row._id === 'cn' ? '중국여행' : '미지정',
      count: row.count,
    })),
    byPath: byPath.map((row) => ({
      path: row._id || '/',
      count: row.count,
    })),
  })
})
