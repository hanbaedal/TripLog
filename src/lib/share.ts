export function sampleShareUrl(sampleId: string, market: 'kr' | 'cn'): string {
  const params = new URLSearchParams()
  params.set('p', 'planner')
  params.set('m', market)
  params.set('fromSample', sampleId)
  return `${window.location.origin}/?${params.toString()}`
}

export async function shareLink(input: {
  title: string
  text: string
  url: string
}): Promise<'shared' | 'copied' | 'cancelled'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: input.title, text: input.text, url: input.url })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    }
  }
  await navigator.clipboard.writeText(input.url)
  return 'copied'
}
