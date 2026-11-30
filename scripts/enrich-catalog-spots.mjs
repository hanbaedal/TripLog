/**
 * 3단계: 카탈로그 관광지 중문·주소 보완 (로컬/CI, MONGODB_URI 필요)
 * Usage: node scripts/enrich-catalog-spots.mjs [cityId]
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import { enrichSpotFields } from '../server/lib/spotEnrich.js'

const cityId = process.argv[2] || ''

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI가 필요합니다.')
  await mongoose.connect(uri)

  const TravelSpot = mongoose.connection.collection('travelspots')
  const query = { catalog: true }
  if (cityId) query.cityId = cityId

  const rows = await TravelSpot.find(query).toArray()
  let updated = 0
  for (const doc of rows) {
    if (!String(doc.cityId || '').startsWith('info-') || String(doc.cityId).startsWith('info-kr-')) continue
    if (doc.nameZh?.trim() && doc.addressZh?.trim()) continue
    const out = await enrichSpotFields({ name: doc.name, cityId: doc.cityId, hint: '' })
    const patch = {}
    if (out.nameZh) patch.nameZh = out.nameZh
    if (out.addressZh) patch.addressZh = out.addressZh
    if (Object.keys(patch).length) {
      await TravelSpot.updateOne({ _id: doc._id }, { $set: patch })
      updated += 1
      console.log(doc.name, '→', out.nameZh, '|', out.addressZh)
    }
  }
  console.log(`updated ${updated} / ${rows.length}`)
  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})