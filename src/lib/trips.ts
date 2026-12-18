import type { Market, Trip } from '../types'
import { isPersonalTrip } from '../data/samples'
import { uid } from './id'
import { tripMarket } from './market'
import { api } from './remote'

export function filterTripsByMarket(trips: Trip[], market: Market): Trip[] {
  return trips.filter((row) => tripMarket(row) === market)
}

export function onlyPersonalTrips(trips: Trip[]): Trip[] {
  return trips.filter(isPersonalTrip)
}

/** 같은 여행지·같은 기간이면 하나의 여행으로 본다. */
export function tripMatchKey(trip: Trip): string | null {
  const destination = (trip.destination || '').trim()
  if (!destination || !trip.startDate || !trip.endDate) return null
  return `${destination}|${trip.startDate}|${trip.endDate}`
}

export function findMatchingTrip(trips: Trip[], trip: Trip): Trip | undefined {
  const key = tripMatchKey(trip)
  if (!key) return undefined
  return trips.find((row) => row.id !== trip.id && tripMatchKey(row) === key)
}

export async function listTrips(): Promise<Trip[]> {
  const data = await api<{ trips: Trip[] }>('/trips')
  return data.trips || []
}

export async function createTripShare(tripId: string): Promise<Trip> {
  const data = await api<{ trip: Trip }>(`/trips/${encodeURIComponent(tripId)}/share`, {
    method: 'POST',
  })
  return data.trip
}

export async function loadSharedTrip(shareId: string): Promise<Trip> {
  const data = await api<{ trip: Trip }>(`/trips/shared/${encodeURIComponent(shareId)}`)
  return data.trip
}

export async function upsertTrip(trip: Trip): Promise<Trip> {
  const target = { ...trip, savedByUser: true as const }
  const data = await api<{ trip: Trip }>(`/trips/${encodeURIComponent(target.id)}`, {
    method: 'PUT',
    body: JSON.stringify(target),
  })
  return data.trip
}

/** 같은 항공·기간의 사본. 관광 일정만 따로 고친다. */
export function copyTrip(trip: Trip): Trip {
  const title = trip.title.endsWith('사본') ? trip.title : `${trip.title} 사본`
  return {
    ...trip,
    id: uid('trip'),
    title,
    shareId: undefined,
    publishedSampleId: undefined,
    savedByUser: true,
    items: trip.items.map((item) => ({ ...item, id: uid('item') })),
  }
}

export type TripBackup = {
  id: string
  sourceTripId: string
  title: string
  startDate: string
  endDate: string
  createdAt: string
}

export async function saveBackups(): Promise<TripBackup[]> {
  const data = await api<{ backups: TripBackup[] }>('/trips/backups', { method: 'POST' })
  return data.backups || []
}

export async function listBackups(): Promise<TripBackup[]> {
  const data = await api<{ backups: TripBackup[] }>('/trips/backups')
  return data.backups || []
}

export async function restoreBackup(backupId: string): Promise<Trip> {
  const data = await api<{ trip: Trip }>(`/trips/backups/${encodeURIComponent(backupId)}/restore`, {
    method: 'POST',
  })
  return data.trip
}

export async function deleteTrip(tripId: string): Promise<Trip[]> {
  const data = await api<{ trips: Trip[] }>(`/trips/${encodeURIComponent(tripId)}`, {
    method: 'DELETE',
  })
  return data.trips || []
}

export async function purgeSampleCopies(trips: Trip[]): Promise<Trip[]> {
  const junk = trips.filter((trip) => trip.savedByUser === false)
  if (!junk.length) return onlyPersonalTrips(trips)
  let list = trips
  for (const row of junk) {
    list = await deleteTrip(row.id)
  }
  return onlyPersonalTrips(list)
}
