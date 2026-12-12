import type { GalleryPhoto } from '../types'

function photoKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '')
}

/** 일정 제목과 같은 갤러리 사진만 고른다. 깨진 사진과 다른 제목은 제외한다. */
export function findGalleryPhotoForTitle(
  title: string,
  photos: GalleryPhoto[],
): GalleryPhoto | undefined {
  const key = photoKey(title)
  if (key.length < 2) return undefined
  const usable = photos.filter((photo) => photo.title && photo.src && !photo.mediaMissing)
  return usable.find((photo) => photoKey(photo.title) === key)
}
