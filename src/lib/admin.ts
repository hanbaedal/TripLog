import type { User } from '../types'
import { api } from './remote'

export type AdminSession = {
  startedAt: string
  lastSeenAt: string
  endedAt: string
  ip?: string
  location?: string
}

export type AdminUser = User & {
  createdAt?: string
  sessions?: AdminSession[]
  totalMs?: number
  sessionCount?: number
}

export async function listUsers(): Promise<AdminUser[]> {
  const data = await api<{ users: AdminUser[] }>('/admin/users')
  return data.users || []
}

export async function listUserSessions(id: string): Promise<AdminSession[]> {
  const data = await api<{ sessions: AdminSession[] }>(`/admin/users/${id}/sessions`)
  return data.sessions || []
}

export async function updateUser(
  id: string,
  input: Partial<Pick<User, 'name' | 'email' | 'phone' | 'role'>> & { password?: string },
): Promise<User> {
  const data = await api<{ user: User }>(`/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return data.user
}

export async function removeUser(id: string): Promise<void> {
  await api(`/admin/users/${id}`, { method: 'DELETE' })
}
