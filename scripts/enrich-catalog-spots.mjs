/**
 * 3단계: 카탈로그 관광지 중문·주소 보완 (로컬/CI, MONGODB_URI 필요)
 * Usage: node scripts/enrich-catalog-spots.mjs [cityId]
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import { TravelSpot } from '../server/models.js'
import { enrichSpotFields } from '../server/lib/spotEnrich.js'

const cityId = process.argv[2] || ''

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI가 필요합니다.')
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || 'triplog' })

  const query = { catalog: true }
  if (cityId) query.cityId = cityId

  const rows = await TravelSpot.find(query)
  let updated = 0
  for (const doc of rows) {
    if (!String(doc.cityId || '').startsWith('info-') || String(doc.cityId).startsWith('info-kr-')) continue
    if (doc.nameZh?.trim() && doc.addressZh?.trim()) continue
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
    if (touched) {
      await doc.save()
      updated += 1
      console.log(doc.name, '→', doc.nameZh, '|', doc.addressZh)
    }
  }
  console.log(`updated ${updated} / ${rows.length}`)
  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})