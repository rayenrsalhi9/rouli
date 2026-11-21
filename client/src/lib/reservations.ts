import type {
  CreateReservationRequest,
  Reservation,
  ReservationStats,
} from '../types'
import { request } from './api'

const SAVED_RESERVATION_IDS_KEY = 'rouli.reservation-ids'

export function createReservation(
  payload: CreateReservationRequest,
): Promise<Reservation> {
  return request<Reservation>('/reservations/', {
    method: 'POST',
    body: payload,
  })
}

export function getReservation(
  id: string,
  signal?: AbortSignal,
): Promise<Reservation> {
  return request<Reservation>(`/reservations/${encodeURIComponent(id)}/`, {
    signal,
  })
}

export function cancelReservation(id: string): Promise<Reservation> {
  return request<Reservation>(
    `/reservations/${encodeURIComponent(id)}/cancel/`,
    { method: 'PATCH' },
  )
}

export function getMyStats(signal?: AbortSignal): Promise<ReservationStats> {
  return request<ReservationStats>('/me/stats/', { signal })
}

export function getMyCoupons(signal?: AbortSignal): Promise<Reservation[]> {
  return request<Reservation[]>('/me/coupons/', { signal })
}

export function getMyReservations(signal?: AbortSignal): Promise<Reservation[]> {
  return request<Reservation[]>('/me/reservations/', { signal })
}

export function getSavedReservationIds(): string[] {
  const saved = window.localStorage.getItem(SAVED_RESERVATION_IDS_KEY)
  if (!saved) return []

  const parsed: unknown = JSON.parse(saved)
  if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string')) {
    throw new Error('Les réservations enregistrées localement sont illisibles.')
  }
  return [...new Set(parsed)]
}

export function rememberReservation(id: string): void {
  const ids = getSavedReservationIds()
  if (!ids.includes(id)) {
    window.localStorage.setItem(
      SAVED_RESERVATION_IDS_KEY,
      JSON.stringify([...ids, id]),
    )
  }
}

export function getLocalDateInputValue(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysToDate(value: string, days: number): string {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day + days)
  return getLocalDateInputValue(date)
}

export function getReservationDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${endDate}T00:00:00Z`)
  return Math.max(1, Math.round((end - start) / 86_400_000))
}

export function formatReservationDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString('fr-TN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatReservationPrice(value: number): string {
  return `${new Intl.NumberFormat('fr-TN', {
    maximumFractionDigits: 2,
  }).format(value)} DT`
}

export const RESERVATION_STATUS_LABELS = {
  pending: 'En attente de retrait',
  active: 'En cours',
  completed: 'Terminée',
  cancelled: 'Annulée',
} as const
