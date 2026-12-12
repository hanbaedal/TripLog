import { ORIGIN_AIRPORTS, DOMESTIC_AIRPORTS, DEST_AIRPORTS } from '../data/airports'
import type { Airport } from '../data/airports'
import { citySlugFromPlace, galleryCityLabel } from '../data/galleryTaxonomy.js'
import type { Trip, TripItem } from '../types'
import { addDays, dateOn } from './dates'

/**
 * 여행의 "체류 도시" 계산 공통 모듈.
 * - 도착 시각이 지난 항공만 체류 도시를 바꾼다. 하루 표시는 정오 기준이다.
 * - 귀국편과, 중국 여행에서 한국으로 들어오는 항공은 그날 도시를 바꾸지 않는다.
 * - 항공편이 없으면 여행 목적지(trip.destination)를 쓴다.
 */

const ALL_AIRPORTS: Airport[] = [...ORIGIN_AIRPORTS, ...DOMESTIC_AIRPORTS, ...DEST_AIRPORTS]

export type FlightStop = {
  item: TripItem
  dayIndex: number
  arrive: Airport
  arriveDate: string
  arriveTime: string
}

export type DayCity = {
  /** 화면·검색에 쓰는 도시명 (예: 상하이, 청두, 제주) */
  label: string
  /** 항공 도착으로 정해진 경우 해당 항공 정보 */
  stop: FlightStop | null
}

function arrivalTexts(item: TripItem): string[] {
  const afterArrow = (text?: string) =>
    text && text.includes('→') ? text.split('→').slice(1).join('→') : ''
  return [item.flight?.destination || '', afterArrow(item.place), afterArrow(item.title)].filter(Boolean)
}

/** 항공 항목에서 도착 공항을 찾는다. 코드(PVG 등)를 우선하고, 없으면 도시·공항명으로 찾는다. */
export function arrivalAirportOf(item: TripItem): Airport | undefined {
  for (const text of arrivalTexts(item)) {
    const codes = [...text.matchAll(/\b([A-Z]{3})\b/g)].map((m) => m[1])
    for (let i = codes.length - 1; i >= 0; i -= 1) {
      const hit = ALL_AIRPORTS.find((a) => a.code === codes[i])
      if (hit) return hit
    }
    const byName = ALL_AIRPORTS.find((a) => text.includes(a.city) || text.includes(a.name))
    if (byName) return byName
  }
  return undefined
}

/** 항공 도착 도시를 화면 라벨로 바꾼다 (갤러리 도시명이 있으면 한글 라벨 사용). */
export function cityLabelOfAirport(airport: Airport): string {
  const slug = citySlugFromPlace(airport.city)
  return (slug && galleryCityLabel(slug)) || airport.city
}

function arrivalClock(item: TripItem, trip: Trip): { date: string; time: string } {
  const departDate = item.flight?.departDate || dateOn(trip.startDate, item.dayIndex)
  const departTime = item.time || '00:00'
  const arriveTime = item.flight?.arriveTime || departTime
  let arriveDate = item.flight?.arriveDate || departDate
  if (!item.flight?.arriveDate && arriveTime < departTime) arriveDate = addDays(departDate, 1)
  return { date: arriveDate, time: arriveTime }
}

/** 귀국과 중국 여행의 한국 도착은 체류 도시를 바꾸지 않는다. */
function countsAsStay(stop: FlightStop, trip: Trip): boolean {
  if (stop.item.flight?.journey === 'return') return false
  if (trip.market !== 'kr' && stop.arrive.country === '한국') return false
  return true
}

/** 도착 기록이 있는 항공 편을 도착 시각 순으로 반환 */
export function flightStops(trip: Trip): FlightStop[] {
  const stops: FlightStop[] = []
  for (const item of trip.items || []) {
    if (item.kind !== 'flight') continue
    const arrive = arrivalAirportOf(item)
    if (!arrive) continue
    const clock = arrivalClock(item, trip)
    stops.push({
      item,
      dayIndex: item.dayIndex,
      arrive,
      arriveDate: clock.date,
      arriveTime: clock.time,
    })
  }
  return stops.sort((a, b) =>
    `${a.arriveDate}T${a.arriveTime}`.localeCompare(`${b.arriveDate}T${b.arriveTime}`),
  )
}

/** 일차의 체류 도시. atTime을 생략하면 정오까지 도착한 도시를 쓴다. */
export function resolveDayCity(trip: Trip, dayIndex: number, atTime = '12:00'): DayCity {
  const cursor = `${dateOn(trip.startDate, dayIndex)}T${atTime}`
  let current: FlightStop | null = null
  for (const stop of flightStops(trip)) {
    if (!countsAsStay(stop, trip)) continue
    if (`${stop.arriveDate}T${stop.arriveTime}` > cursor) continue
    current = stop
  }
  if (current) return { label: cityLabelOfAirport(current.arrive), stop: current }
  return { label: trip.destination || '', stop: null }
}

/**
 * 도착 항공 기준 숙박 기간.
 * 체크인 = 도착한 날, 체크아웃 = 다음 항공편 출발(다음 항공의 날). 다음 항공이 없으면 여행 종료일.
 */
export function stayWindowForStop(trip: Trip, stop: FlightStop): { checkIn: string; checkOut: string } {
  const stops = flightStops(trip)
  const index = stops.findIndex((s) => s.item.id === stop.item.id)
  const next = index >= 0 ? stops[index + 1] : undefined
  const checkIn = stop.arriveDate || dateOn(trip.startDate, stop.dayIndex)
  let checkOut = next && next.dayIndex > stop.dayIndex ? dateOn(trip.startDate, next.dayIndex) : trip.endDate
  if (checkOut < checkIn) checkOut = checkIn
  return { checkIn, checkOut }
}
