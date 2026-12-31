import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { PageShell } from './PageShell'
import { isSupervisor } from '../lib/auth'
import { listUserSessions, listUsers, removeUser, updateUser, type AdminSession, type AdminUser } from '../lib/admin'
import type { SiteNav } from '../lib/siteNav'

export function UsersAdminPage(nav: SiteNav) {
  const [rows, setRows] = useState<AdminUser[]>([])
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<'user' | 'supervisor'>('user')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [historyUser, setHistoryUser] = useState<AdminUser | null>(null)
  const [history, setHistory] = useState<AdminSession[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  useEffect(() => {
    if (!nav.user) {
      nav.go.auth()
      return
    }
    if (!isSupervisor(nav.user)) {
      nav.go.home()
      return
    }
    void listUsers().then(setRows)
  }, [nav.user])

  function startEdit(user: AdminUser) {
    setEditing(user)
    setName(user.name)
    setEmail(user.email)
    setPhone(user.phone || '')
    setRole(user.role === 'supervisor' ? 'supervisor' : 'user')
    setPassword('')
    setError('')
  }

  function reset() {
    setEditing(null)
    setName('')
    setEmail('')
    setPhone('')
    setRole('user')
    setPassword('')
    setError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    setError('')
    try {
      await updateUser(editing.id, {
        name: name.trim(),
        email: email.trim(),
        phone,
        role,
        password: password.trim() || undefined,
      })
      setRows(await listUsers())
      reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했습니다.')
    }
  }

  async function remove(id: string) {
    if (!window.confirm('이 회원을 삭제할까요?')) return
    setError('')
    try {
      await removeUser(id)
      setRows(await listUsers())
      if (editing?.id === id) reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : '삭제하지 못했습니다.')
    }
  }

  function kst(iso: string): string {
    if (!iso) return '—'
    return new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false })
  }

  function stayedMs(ms: number): string {
    if (!Number.isFinite(ms) || ms < 0) return '—'
    const totalSec = Math.max(0, Math.round(ms / 1000))
    const hour = Math.floor(totalSec / 3600)
    const minute = Math.floor((totalSec % 3600) / 60)
    const second = totalSec % 60
    const parts: string[] = []
    if (hour) parts.push(`${hour}시간`)
    if (minute) parts.push(`${minute}분`)
    if (second || parts.length === 0) parts.push(`${second}초`)
    return parts.join(' ')
  }

  function sessionEndMs(session: AdminSession): number {
    if (session.endedAt) return Date.parse(session.endedAt)
    const seen = Date.parse(session.lastSeenAt)
    if (Number.isFinite(seen) && Date.now() - seen <= 5 * 60 * 1000) return Date.now()
    return seen
  }

  function stayed(session: AdminSession): string {
    const start = Date.parse(session.startedAt)
    const end = sessionEndMs(session)
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '—'
    return stayedMs(end - start)
  }

  function placeLabel(session: AdminSession): string {
    if (session.location) return session.location
    if (session.ip) return '위치 확인 불가'
    return '기록 없음'
  }

  function ipLabel(session: AdminSession): string {
    return session.ip || '기록 없음'
  }

  function lastSession(user: AdminUser): AdminSession | undefined {
    return [...(user.sessions || [])].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0]
  }

  function closeHistory() {
    setHistoryUser(null)
    setHistory([])
    setHistoryError('')
    setHistoryLoading(false)
  }

  async function openHistory(user: AdminUser) {
    const seeded = [...(user.sessions || [])].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    setHistoryUser(user)
    setHistory(seeded)
    setHistoryError('')
    setHistoryLoading(true)
    try {
      const rows = await listUserSessions(user.id)
      setHistory(rows.length ? rows : seeded)
    } catch (err) {
      if (!seeded.length) {
        setHistoryError(err instanceof Error ? err.message : '접속 기록을 불러오지 못했습니다.')
      }
    } finally {
      setHistoryLoading(false)
    }
  }

  if (!isSupervisor(nav.user)) return null

  const sortedRows = [...rows].sort((a, b) =>
    (a.name || a.email).localeCompare(b.name || b.email, 'ko'),
  )

  return (
    <PageShell {...nav}>
      <section className="wrap section">
        <div className="section-head">
          <h2>회원 관리</h2>
        </div>
        {editing ? (
          <div className="modal-back" onClick={reset} role="presentation">
            <form
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-edit-title"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void submit(e)}
            >
              <h2 id="user-edit-title">회원 수정</h2>
              <p className="muted">
                {editing.name} · {editing.email}
              </p>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="이름" required />
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="이메일" required />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="전화번호" />
              <label>
                역할
                <select value={role} onChange={(e) => setRole(e.target.value as 'user' | 'supervisor')}>
                  <option value="user">회원</option>
                  <option value="supervisor">슈퍼바이저</option>
                </select>
              </label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="새 비밀번호(선택)"
                type="password"
              />
              {error ? <p className="muted">{error}</p> : null}
              <div className="modal-actions">
                <button className="btn ghost" type="button" onClick={reset}>
                  취소
                </button>
                <button className="btn" type="submit">
                  저장
                </button>
              </div>
            </form>
          </div>
        ) : null}
        {historyUser ? (
          <div className="modal-back" onClick={closeHistory} role="presentation">
            <div
              className="modal session-history-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="session-history-title"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="session-history-title">접속기록</h2>
              <p className="muted">
                {historyUser.name} · {historyUser.email}
              </p>
              <p className="muted">
                접속 기록 {historyUser.sessionCount || history.length}건 · 누적 접속 시간 {stayedMs(historyUser.totalMs || 0)}
              </p>
              {historyLoading ? <p className="muted">불러오는 중…</p> : null}
              {historyError ? <p className="muted">{historyError}</p> : null}
              {!historyLoading && !historyError && history.length === 0 ? (
                <p className="muted">접속 기록이 없습니다. 이 기능 이후의 접속부터 남습니다.</p>
              ) : null}
              <div className="session-history">
                {history.map((session) => (
                  <div className="session-history-row" key={`${historyUser.id}-${session.startedAt}-${session.lastSeenAt}`}>
                    <p className="session-start">접속 {kst(session.startedAt)}</p>
                    <p>
                      머문 시간 {stayed(session)} ·{' '}
                      <span className={session.endedAt ? 'session-end' : undefined}>
                        떠난 시간 {session.endedAt ? kst(session.endedAt) : '접속 중'}
                      </span>
                    </p>
                    <p className="session-place">접속 위치 {placeLabel(session)}</p>
                    <p className="session-ip">아이피 {ipLabel(session)}</p>
                  </div>
                ))}
              </div>
              <div className="modal-actions">
                <button className="btn ghost" type="button" onClick={closeHistory}>
                  닫기
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <div className="admin-table users-table">
          {sortedRows.map((user) => {
            const last = lastSession(user)
            return (
            <div className="admin-user-block" key={user.id}>
              <div className="admin-row">
                <span>{user.name}</span>
                <span className="admin-row-email">{user.email}</span>
                <span className="muted">{user.role === 'supervisor' ? '슈퍼바이저' : '회원'}</span>
                <div className="nav-actions">
                  <button className="btn ghost" type="button" onClick={() => void openHistory(user)}>
                    접속기록
                  </button>
                  <button className="btn ghost" type="button" onClick={() => startEdit(user)}>
                    수정
                  </button>
                  {user.id !== nav.user?.id ? (
                    <button className="btn ghost" type="button" onClick={() => void remove(user.id)}>
                      삭제
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="admin-sessions">
                {last ? (
                  <>
                    <p>
                      <span className="session-start">접속 {kst(last.startedAt)}</span>
                      {' · '}
                      머문 시간 {stayed(last)}
                      {' · '}
                      <span className={last.endedAt ? 'session-end' : undefined}>
                        떠난 시간 {last.endedAt ? kst(last.endedAt) : '접속 중'}
                      </span>
                    </p>
                    <p className="session-place">접속 위치 {placeLabel(last)}</p>
                    <p className="session-ip">아이피 {ipLabel(last)}</p>
                    <p className="muted">
                      누적 접속 시간 {stayedMs(user.totalMs || 0)}
                      {user.sessionCount && user.sessionCount > 1 ? ` · 이전 기록 ${user.sessionCount - 1}건` : ''}
                    </p>
                  </>
                ) : (
                  <p className="muted">접속 기록이 없습니다. 이 기능 이후의 접속부터 남습니다.</p>
                )}
              </div>
            </div>
            )
          })}
        </div>
      </section>
    </PageShell>
  )
}
