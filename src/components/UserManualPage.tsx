import { useEffect, useState } from 'react'
import { PageShell } from './PageShell'
import type { SiteNav } from '../lib/siteNav'
import {
  USER_MANUAL_DOWNLOAD_NAME,
  USER_MANUAL_FILE,
  USER_MANUAL_SLIDES,
  userManualAvailable,
  userManualViewerUrl,
} from '../lib/userManual'

export function UserManualPage(nav: SiteNav) {
  const [ready, setReady] = useState<boolean | null>(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    void userManualAvailable().then(setReady)
  }, [])

  const downloadHref = USER_MANUAL_FILE
  const slide = USER_MANUAL_SLIDES[index] || USER_MANUAL_SLIDES[0]
  const last = USER_MANUAL_SLIDES.length - 1

  return (
    <PageShell {...nav} wide shellClass="manual-shell">
      <section className="wrap section manual-page">
        <div className="section-head manual-head">
          <div>
            <h2>사용자메뉴얼</h2>
            <p className="muted manual-lead">TripLog 이용 방법을 PPT 형식으로 보거나 파일로 저장할 수 있습니다.</p>
          </div>
          <div className="manual-actions">
            <a
              className="btn"
              href={downloadHref}
              download={USER_MANUAL_DOWNLOAD_NAME}
              aria-disabled={ready === false}
              onClick={(e) => {
                if (ready === false) e.preventDefault()
              }}
            >
              PPT 다운로드
            </a>
            <a className="btn ghost" href={userManualViewerUrl()} target="_blank" rel="noopener noreferrer">
              새 창에서 열기
            </a>
          </div>
        </div>

        {ready === null ? <p className="muted">메뉴얼을 불러오는 중…</p> : null}
        {ready === false ? (
          <p className="form-error">메뉴얼 파일을 찾지 못했습니다. 관리자에게 문의해 주세요.</p>
        ) : null}
        {ready ? (
          <div className="manual-viewer-wrap">
            <article className="manual-slide" aria-live="polite">
              <p className="manual-slide-kicker">
                {index + 1} / {USER_MANUAL_SLIDES.length}
              </p>
              <h3>{slide.title}</h3>
              <ul>
                {slide.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
            <div className="manual-slide-nav">
              <button className="btn ghost" type="button" disabled={index === 0} onClick={() => setIndex((n) => Math.max(0, n - 1))}>
                이전
              </button>
              <button className="btn ghost" type="button" disabled={index === last} onClick={() => setIndex((n) => Math.min(last, n + 1))}>
                다음
              </button>
            </div>
            <p className="muted manual-viewer-note">
              슬라이드는 이 페이지에서 바로 볼 수 있습니다. 파일로 보관하려면 PPT 다운로드를 눌러 주세요.
            </p>
          </div>
        ) : null}
      </section>
    </PageShell>
  )
}
