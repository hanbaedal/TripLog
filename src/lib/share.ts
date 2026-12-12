import { api } from './remote'

const SITE_ORIGIN = 'https://triplog.my'

/** 카카오에 등록한 주소와 맞추기 위해 www 와 기본 주소를 같은 출처로 둔다. */
export function shareOrigin(): string {
  if (typeof window === 'undefined') return SITE_ORIGIN
  const host = window.location.hostname
  if (host === 'triplog.my' || host === 'www.triplog.my') return SITE_ORIGIN
  return window.location.origin
}

export function sampleShareUrl(sampleId: string, market: 'kr' | 'cn'): string {
  const params = new URLSearchParams()
  params.set('p', 'planner')
  params.set('m', market)
  params.set('fromSample', sampleId)
  return `${shareOrigin()}/?${params.toString()}`
}

export function tripShareUrl(shareId: string, market: 'kr' | 'cn'): string {
  const params = new URLSearchParams()
  params.set('p', 'planner')
  params.set('m', market)
  params.set('share', shareId)
  return `${shareOrigin()}/?${params.toString()}`
}

export async function copyShareUrl(url: string): Promise<void> {
  await navigator.clipboard.writeText(url)
}

export type WebShareTarget = 'line' | 'facebook' | 'x' | 'telegram' | 'mail' | 'sms'

/** 스토어 설치 화면을 거치지 않고, 각 서비스의 웹 공유 주소로 연다. */
export function webShareHref(target: WebShareTarget, input: { title: string; text: string; url: string }): string {
  const url = encodeURIComponent(input.url)
  const text = encodeURIComponent(`${input.title}\n${input.text}`)
  const subject = encodeURIComponent(input.title)
  if (target === 'line') return `https://social-plugins.line.me/lineit/share?url=${url}`
  if (target === 'facebook') return `https://www.facebook.com/sharer/sharer.php?u=${url}`
  if (target === 'x') return `https://twitter.com/intent/tweet?url=${url}&text=${text}`
  if (target === 'telegram') return `https://t.me/share/url?url=${url}&text=${text}`
  if (target === 'mail') return `mailto:?subject=${subject}&body=${text}%0A${url}`
  return `sms:?body=${text}%0A${url}`
}

export function openWebShare(target: WebShareTarget, input: { title: string; text: string; url: string }) {
  const href = webShareHref(target, input)
  if (target === 'mail' || target === 'sms') {
    window.location.href = href
    return
  }
  window.open(href, '_blank', 'noopener,noreferrer')
}

type KakaoShare = {
  isInitialized: () => boolean
  init: (key: string) => void
  Share: {
    sendDefault: (input: {
      objectType: 'feed'
      content: {
        title: string
        description: string
        imageUrl: string
        imageWidth?: number
        imageHeight?: number
        link: { mobileWebUrl: string; webUrl: string }
      }
      buttons?: {
        title: string
        link: { mobileWebUrl: string; webUrl: string }
      }[]
    }) => void
  }
}

declare global {
  interface Window {
    Kakao?: KakaoShare
  }
}

let kakaoLoading: Promise<KakaoShare | null> | null = null

function loadKakaoSdk(): Promise<KakaoShare | null> {
  if (window.Kakao) return Promise.resolve(window.Kakao)
  if (kakaoLoading) return kakaoLoading
  kakaoLoading = new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'
    script.async = true
    script.onload = () => resolve(window.Kakao ?? null)
    script.onerror = () => resolve(null)
    document.head.appendChild(script)
  })
  return kakaoLoading
}

/** 카카오톡 공유 창을 연다. 키가 없거나 SDK를 불러오지 못하면 false */
export async function shareToKakao(input: {
  title: string
  text: string
  url: string
  imageUrl?: string
}): Promise<boolean> {
  try {
    const config = await api<{ kakaoJavascriptKey?: string | null }>('/auth/providers')
    const key = String(config.kakaoJavascriptKey || '').trim()
    if (!key) return false
    const kakao = await loadKakaoSdk()
    if (!kakao) return false
    if (!kakao.isInitialized()) kakao.init(key)
    const link = { mobileWebUrl: input.url, webUrl: input.url }
    kakao.Share.sendDefault({
      objectType: 'feed',
      content: {
        title: input.title,
        description: input.text,
        imageUrl: input.imageUrl || `${shareOrigin()}/brand/share-cover.png`,
        imageWidth: 800,
        imageHeight: 800,
        link,
      },
      buttons: [{ title: '일정 보기', link }],
    })
    return true
  } catch {
    return false
  }
}
