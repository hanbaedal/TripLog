import { useState } from 'react'
import { PageShell } from './PageShell'
import type { Trip } from '../types'
import { formatRange } from '../lib/dates'
import { krw, summarize } from '../lib/costs'
import type { TripBackup } from '../lib/trips'
import type { SiteNav } from '../lib/siteNav'

type Props = SiteNav & {
  trips: Trip[]
  onOpen: (trip: Trip) => void
  onNew: () => void
  onDelete: (id: string) => void
  onCopy: (trip: Trip) => void
  onLoadBackups: () => Promise<TripBackup[]>
  onSaveBackups: () => Promise<TripBackup[]>
  onRestore: (backupId: string) => void
  onPublish: (trip: Trip) => void
  onUnpublish: (trip: Trip) => void
}

export function TripList({ trips, onOpen, onNew, onDelete, onCopy, onLoadBackups, onSaveBackups, onRestore, onPublish, onUnpublish, ...nav }: Props) {
  const [backups, setBackups] = useState<TripBackup[] | null>(null)
  const [backupError, setBackupError] = useState('')

  async function showBackups() {
    setBackupError('')
    try {
      setBackups(await onLoadBackups())
    } catch {
      setBackupError('백업을 불러오지 못했습니다.')
      setBackups([])
    }
  }

  async function saveNow() {
    setBackupError('')
    try {
      setBackups(await onSaveBackups())
    } catch {
      setBackupError('지금 일정을 백업하지 못했습니다.')
      setBackups([])
    }
  }

  return (
    <PageShell {...nav}>
      <section className="wrap section">
        <div className="section-head">
          <h2>{nav.user ? `${nav.user.name}의 여행` : '저장된 여행'}</h2>
          <div className="nav-actions">
            <button className="btn ghost" type="button" onClick={() => void saveNow()}>
              백업
            </button>
            <button className="btn ghost" type="button" onClick={() => void showBackups()}>
              백업 목록
            </button>
            <button className="btn" type="button" onClick={onNew}>
              새 여행
            </button>
            <button className="btn" type="button" onClick={nav.go.profile}>
              내정보수정
            </button>
          </div>
        </div>

        {backups ? (
          <div className="trip-backups">
            <div className="section-head">
              <h3>백업</h3>
              <button className="btn ghost" type="button" onClick={() => setBackups(null)}>닫기</button>
            </div>
            {backupError ? <p className="gallery-write-error">{backupError}</p> : null}
            {backups.length === 0 ? <p className="muted">아직 백업이 없습니다. 백업을 누르면 일정마다 하나씩 남고, 다시 누르면 그 백업이 바뀝니다.</p> : null}
            {backups.map((row) => (
              <div className="trip-backup-row" key={row.id}>
                <div>
                  <strong>{row.title}</strong>
                  <p className="muted">{formatRange(row.startDate, row.endDate)} · {row.createdAt.slice(0, 16).replace('T', ' ')}</p>
                </div>
                <button className="btn ghost" type="button" onClick={() => onRestore(row.id)}>복구</button>
              </div>
            ))}
          </div>
        ) : null}

        {trips.length === 0 ? null : (
          <div className="trip-grid">
            {trips.map((trip) => {
              const sum = summarize(trip)
              const published = Boolean(trip.publishedSampleId)
              return (
                <article className="trip-card" key={trip.id}>
                  <button type="button" className="trip-card-main" onClick={() => onOpen(trip)}>
                    <div className="kicker">{trip.destination || '목적지 미정'}</div>
                    <h3>{trip.title}</h3>
                    <p className="muted">{formatRange(trip.startDate, trip.endDate)}</p>
                    <p className="cost-n" style={{ marginTop: 10 }}>{krw(sum.total)}</p>
                    <p className="muted">성인 {trip.adults}{trip.children ? ` · 소아 ${trip.children}` : ''} · {trip.items.length}개 항목</p>
                    {published ? <p className="muted">추천 일정에 공개됨</p> : null}
                  </button>
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => (published ? onUnpublish(trip) : onPublish(trip))}
                  >
                    {published ? '공개 취소' : '공개'}
                  </button>
                  <button className="btn ghost" type="button" onClick={() => onCopy(trip)}>
                    복사
                  </button>
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => onDelete(trip.id)}
                  >
                    삭제
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </PageShell>
  )
}
