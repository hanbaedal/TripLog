import type { GalleryPhoto } from '../types'

function photoKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, '')
    .replace(/[()（）[\]【】·・,，./]/g, '')
}

function sharedPrefix(left: string, right: string): number {
  const limit = Math.min(left.length, right.length)
  let index = 0
  while (index < limit && left[index] === right[index]) index += 1
  return index
}

const PLACE_PREFIXES = [
  '서귀포',
  '양평',
  '가평',
  '파주',
  '수원',
  '용인',
  '춘천',
  '강릉',
  '속초',
  '단양',
  '제천',
  '공주',
  '부여',
  '경주',
  '부산',
  '포항',
  '전주',
  '담양',
  '순천',
  '여수',
  '제주',
  '서울',
]

function preferPhoto(left: GalleryPhoto, right: GalleryPhoto, titleKey: string): number {
  const leftSight = left.category === 'sight' ? 0 : 1
  const rightSight = right.category === 'sight' ? 0 : 1
  if (leftSight !== rightSight) return leftSight - rightSight
  const leftCatalog = left.catalog ? 0 : 1
  const rightCatalog = right.catalog ? 0 : 1
  if (leftCatalog !== rightCatalog) return leftCatalog - rightCatalog
  const coast = /해변|해수욕장|더베이|해운대|광안리/.test(titleKey)
  if (coast) {
    const leftCoast = /해수욕장|해변/.test(photoKey(left.title)) ? 0 : 1
    const rightCoast = /해수욕장|해변/.test(photoKey(right.title)) ? 0 : 1
    if (leftCoast !== rightCoast) return leftCoast - rightCoast
  }
  return Math.abs(photoKey(left.title).length - titleKey.length) - Math.abs(photoKey(right.title).length - titleKey.length)
}

function matchTitle(key: string, usable: GalleryPhoto[]): GalleryPhoto | undefined {
  const exact = usable.find((photo) => photoKey(photo.title) === key)
  if (exact) return exact

  const contained = usable
    .filter((photo) => {
      const photoTitle = photoKey(photo.title)
      return photoTitle.length >= 3 && key.includes(photoTitle)
    })
    .sort((a, b) => photoKey(b.title).length - photoKey(a.title).length || preferPhoto(a, b, key))
  if (contained[0]) return contained[0]

  const inside = usable.filter((photo) => key.length >= 3 && photoKey(photo.title).includes(key))
  if (inside.length === 1) return inside[0]

  if (key.length < 3) return undefined
  const prefixed = usable
    .map((photo) => ({ photo, prefix: sharedPrefix(key, photoKey(photo.title)) }))
    .filter((row) => row.prefix >= 3)
    .sort((a, b) => b.prefix - a.prefix || preferPhoto(a.photo, b.photo, key))
  return prefixed[0]?.photo
}

/** 일정 제목과 같은 갤러리 사진만 고른다. 깨진 사진과 다른 제목은 제외한다. */
export function findGalleryPhotoForTitle(
  title: string,
  photos: GalleryPhoto[],
  kind?: string,
): GalleryPhoto | undefined {
  const key = photoKey(title)
  if (key.length < 2) return undefined
  const usable = photos.filter((photo) => photo.title && photo.src && !photo.mediaMissing)

  if (kind === 'hotel') {
    const hotels = usable.filter((photo) => photo.category === 'hotel')
    const exact = hotels.find((photo) => photoKey(photo.title) === key)
    if (exact) return exact
    return hotels
      .filter((photo) => {
        const photoTitle = photoKey(photo.title)
        return photoTitle.length >= 3 && key.includes(photoTitle)
      })
      .sort((a, b) => photoKey(b.title).length - photoKey(a.title).length)[0]
  }

  const direct = matchTitle(key, usable)
  if (direct) return direct

  const place = PLACE_PREFIXES.find((name) => key.startsWith(name) && key.length - name.length >= 3)
  if (!place) return undefined
  return matchTitle(key.slice(place.length), usable)
}
