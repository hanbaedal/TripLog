/** 무료 공개 라이선스를 확인하지 못한 관광지 사진. 화면에서는 쓰지 않습니다. */
export const BLOCKED_SPOT_PHOTO_IDS = new Set([
  'spot-kr-gangwon-2',
  'spot-kr-gangwon-3',
  'spot-kr-gangwon-7',
  'spot-kr-gangwon-9',
  'spot-kr-gangwon-11',
  'spot-kr-chungcheong-4',
  'spot-kr-chungcheong-5',
  'spot-kr-chungcheong-7',
  'spot-kr-chungcheong-15',
  'spot-kr-chungcheong-16',
  'spot-kr-gyeonggi-10',
  'spot-kr-gyeongsang-1',
  'spot-kr-gyeongsang-15',
  'spot-kr-gyeongsang-37',
  'spot-kr-gyeongsang-38',
  'spot-kr-gyeongsang-39',
  'spot-kr-jeolla-6',
  'spot-kr-jeolla-9',
  'spot-kr-jeolla-21',
  'spot-kr-jeolla-23',
  'spot-kr-jeolla-25',
])

export function spotPhotoAllowed(id) {
  return !BLOCKED_SPOT_PHOTO_IDS.has(String(id || ''))
}
