import { Capacitor } from '@capacitor/core'

/** Static file under public/manual/ — replace to update the manual. */
export const USER_MANUAL_FILE = '/manual/triplog-user-manual.pptx'
export const USER_MANUAL_DOWNLOAD_NAME = 'TripLog-사용자메뉴얼.pptx'
/** Office 뷰어가 이전 실패 파일을 기억하지 않도록 파일 주소에 붙인다. */
const USER_MANUAL_REV = '3'

export const USER_MANUAL_SLIDES: { title: string; lines: string[] }[] = [
  {
    title: 'TripLog 사용자 메뉴얼',
    lines: ['해수의 여행일지 — 여행 일정·정보·갤러리'],
  },
  {
    title: '시작하기',
    lines: ['회원가입 / 로그인 (이메일·카카오·Google)', '한국·중국 시장 전환 (헤더 국기)', '추천 일정에서 샘플 일정 미리보기'],
  },
  {
    title: '내 여행 · 플래너',
    lines: ['새 여행 만들기 · 일정 저장', '항목 추가: 항공·호텔·식사·관광·교통', '가이드북 보기 · 추천 일정 게시(권한)'],
  },
  {
    title: '정보 · 커뮤니티',
    lines: ['전철타고 · 여행 정보 · 갤러리', '자유게시판 · 문의사항', '사이트맵에서 전체 메뉴 확인'],
  },
]

export function userManualPublicUrl(): string {
  const base = Capacitor.isNativePlatform() ? 'https://triplog-361k.onrender.com' : window.location.origin
  const url = new URL(USER_MANUAL_FILE, base)
  url.searchParams.set('v', USER_MANUAL_REV)
  return url.href
}

export function userManualViewerUrl(): string {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(userManualPublicUrl())}`
}

export async function userManualAvailable(): Promise<boolean> {
  try {
    const res = await fetch(USER_MANUAL_FILE, { method: 'HEAD', cache: 'no-store' })
    return res.ok
  } catch {
    return false
  }
}
