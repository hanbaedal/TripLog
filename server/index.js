import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import express from 'express'
import mongoose from 'mongoose'
import { authRouter } from './routes/auth.js'
import { tripsRouter } from './routes/trips.js'
import { flightsRouter } from './routes/flights.js'
import { samplesRouter, seedSamples } from './routes/samples.js'
import { boardRouter, galleryRouter, inquiryRouter } from './routes/community.js'
import { seedGallery } from './seedGallery.js'
import { seedTravelInfo, travelInfoRouter } from './routes/travelInfo.js'
import { taxonomyRouter } from './routes/taxonomy.js'
import { adminRouter } from './routes/admin.js'
import { visitsRouter } from './routes/visits.js'
import { seedTaxonomy } from './seedTaxonomy.js'
import { tourbusRouter, seedTourBus } from './routes/tourbus.js'
import {
  ensureGalleryUploadDir,
  migrateGalleryDataUrls,
  purgeGalleryAndTripPhotoRefs,
  uploadRoot,
} from './galleryStorage.js'
import { renderAppHtml } from './lib/pageHtml.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
app.set('trust proxy', 1)
const port = Number(process.env.PORT) || 3001
const mongoUri = process.env.MONGODB_URI
const origin = process.env.CORS_ORIGIN
const corsOrigins = [
  ...(origin ? origin.split(',').map((s) => s.trim()).filter(Boolean) : []),
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]

app.use(express.json({ limit: '6mb' }))
app.use(
  cors({
    origin: origin ? corsOrigins : true,
  }),
)

app.use('/uploads', express.static(uploadRoot()))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    db: mongoose.connection.readyState === 1 ? 'up' : 'down',
    service: 'TripLog',
  })
})

app.use('/api/auth', authRouter)
app.use('/api/trips', tripsRouter)
app.use('/api/flights', flightsRouter)
app.use('/api/samples', samplesRouter)
app.use('/api/gallery', galleryRouter)
app.use('/api/board', boardRouter)
app.use('/api/inquiries', inquiryRouter)
app.use('/api/travel-info', travelInfoRouter)
app.use('/api/taxonomy', taxonomyRouter)
app.use('/api/tourbus', tourbusRouter)
app.use('/api/admin', adminRouter)
app.use('/api/visits', visitsRouter)

const dist = path.join(__dirname, '..', 'dist')
const indexHtml = path.join(dist, 'index.html')
app.use(
  express.static(dist, {
    index: false,
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      }
    },
  }),
)
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
  void renderAppHtml(req, indexHtml)
    .then((html) => {
      res.setHeader('Cache-Control', 'no-store')
      res.type('html').send(html)
    })
    .catch(next)
})

function assertJwtSecret() {
  const secret = process.env.JWT_SECRET
  const isProd = process.env.NODE_ENV === 'production'
  if (isProd && (!secret || secret === 'triplog-dev-secret' || secret === 'change-me')) {
    console.error('JWT_SECRET must be set to a strong value in production')
    process.exit(1)
  }
}

async function start() {
  assertJwtSecret()
  if (!mongoUri) {
    console.error('MONGODB_URI is missing')
    process.exit(1)
  }
  await mongoose.connect(mongoUri, { dbName: process.env.MONGODB_DB || 'triplog' })
  await ensureGalleryUploadDir()
  await migrateGalleryDataUrls()
  await purgeGalleryAndTripPhotoRefs()
  await seedSamples()
  await seedGallery()
  await seedTravelInfo()
  await seedTaxonomy()
  await seedTourBus()
  app.listen(port, () => {
    console.log(`TripLog listening on ${port}`)
  })
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
