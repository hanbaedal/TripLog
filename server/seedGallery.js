import { GalleryCatalogRemoval, GalleryPhoto } from './models.js'
import { FOOD_PHOTOS, GALLERY_PHOTOS } from '../src/data/galleryCatalog.js'
import { KR_GALLERY_PHOTOS, KR_RETIRED_GALLERY_IDS } from '../src/data/krGalleryCatalog.js'
import { KR_SPOT_GALLERY_PHOTOS } from '../src/data/krSpotGalleryCatalog.js'
import { KR_SUBWAY_GALLERY_PHOTOS } from '../src/data/krSubwayGalleryCatalog.js'
import { CN_FAMOUS_GALLERY_PHOTOS } from '../src/data/cnFamousCatalog.js'
import { CN_CITY_SPOT_GALLERY_PHOTOS } from '../src/data/cnCitySpotGallery.js'
import { SAMPLE_MEAL_PHOTOS } from '../src/data/sampleMealPhotos.js'
import { CN_EXTRA_SPOTS } from '../src/data/cnExtraSpotCatalog.js'
import { KR_EXTRA_SPOTS } from '../src/data/krExtraSpotCatalog.js'
import { krAttractionCity } from '../src/data/krAttractionCities.js'
import { PHOTO_CREDITS } from '../src/data/photoCredits.js'
import { normalizeCity, normalizeGalleryCategory, normalizeSightType } from '../src/data/galleryTaxonomy.js'

const EXTRA_GALLERY_PHOTOS = [
  ...CN_EXTRA_SPOTS.filter((spot) => PHOTO_CREDITS[spot.id]).map((spot) => ({
    id: spot.id,
    title: spot.name,
    src: `/samples/spots/${spot.id}.jpg`,
    catalog: true,
    city: String(spot.cityId || '').replace(/^info-/, ''),
    category: 'sight',
    sightType: 'town',
  })),
  ...KR_EXTRA_SPOTS.filter((spot) => PHOTO_CREDITS[spot.id]).map((spot) => {
    const city = krAttractionCity(spot.city)
    return {
      id: spot.id,
      title: spot.name,
      src: `/samples/spots/${spot.id}.jpg`,
      catalog: true,
      city: city?.slug || 'kr-seoul',
      category: 'sight',
      sightType: 'town',
    }
  }),
]

function catalogMeta(row) {
  return {
    city: normalizeCity(row.city || row.id),
    category: normalizeGalleryCategory(row.category || 'sight'),
    sightType: normalizeSightType(row.sightType || 'town', row.category || 'sight'),
  }
}

async function upsertCatalogPhoto(row) {
  const meta = catalogMeta(row)
  const existing = await GalleryPhoto.findOne({ photoId: row.id })
  if (!existing) {
    await GalleryPhoto.create({
      photoId: row.id,
      title: row.title,
      src: row.src || '',
      ...meta,
      catalog: true,
      ownerId: null,
      ownerName: '',
      at: new Date(),
    })
    return
  }
  const patch = {}
  if (!String(existing.title || '').trim()) patch.title = row.title
  if (!existing.city) patch.city = meta.city
  if (!existing.category) patch.category = meta.category
  if (!existing.sightType && meta.sightType) patch.sightType = meta.sightType
  const stored = String(existing.src || '').trim()
  const seedSrc = String(row.src || '').trim()
  if (seedSrc.startsWith('/samples/') && (!stored || /^https?:/i.test(stored))) patch.src = seedSrc
  if (Object.keys(patch).length) await GalleryPhoto.updateOne({ photoId: row.id }, { $set: patch })
}

export async function purgeEmptyGalleryPhotos() {
  const rows = await GalleryPhoto.find({}, { photoId: 1, src: 1 }).lean()
  const emptyIds = rows.filter((row) => !String(row.src || '').trim()).map((row) => row.photoId)
  if (!emptyIds.length) return 0
  await GalleryPhoto.deleteMany({ photoId: { $in: emptyIds } })
  return emptyIds.length
}

export async function seedGallery() {
  await purgeEmptyGalleryPhotos()

  const removedRows = await GalleryCatalogRemoval.find({}, { photoId: 1 }).lean()
  const removed = new Set(removedRows.map((row) => row.photoId))

  for (const row of [
    ...GALLERY_PHOTOS,
    ...FOOD_PHOTOS,
    ...KR_GALLERY_PHOTOS,
    ...KR_SPOT_GALLERY_PHOTOS,
    ...KR_SUBWAY_GALLERY_PHOTOS,
    ...CN_FAMOUS_GALLERY_PHOTOS,
    ...CN_CITY_SPOT_GALLERY_PHOTOS,
    ...SAMPLE_MEAL_PHOTOS,
    ...EXTRA_GALLERY_PHOTOS,
  ]) {
    if (removed.has(row.id)) continue
    await upsertCatalogPhoto(row)
  }

  await GalleryPhoto.deleteMany({ photoId: { $in: KR_RETIRED_GALLERY_IDS }, catalog: true })
}
