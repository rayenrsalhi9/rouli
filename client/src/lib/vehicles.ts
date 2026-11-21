import type { Agency, Category, Vehicle, VehicleDetail, VehiclePage } from '../types'
import { request } from './api'

export { ApiError, getErrorMessage } from './api'

export function getVehicles(
  params: URLSearchParams = new URLSearchParams(),
  signal?: AbortSignal,
): Promise<VehiclePage> {
  const query = params.toString()
  return request<VehiclePage>(`/vehicles/${query ? `?${query}` : ''}`, { signal })
}

export function getVehicle(slug: string, signal?: AbortSignal): Promise<VehicleDetail> {
  return request<VehicleDetail>(`/vehicles/${encodeURIComponent(slug)}/`, { signal })
}

export function getRelatedVehicles(slug: string, signal?: AbortSignal): Promise<Vehicle[]> {
  return request<Vehicle[]>(`/vehicles/${encodeURIComponent(slug)}/related/`, { signal })
}

export function getAgencies(signal?: AbortSignal): Promise<Agency[]> {
  return request<Agency[]>('/agencies/', { signal })
}

export function getAgency(slug: string, signal?: AbortSignal): Promise<Agency> {
  return request<Agency>(`/agencies/${encodeURIComponent(slug)}/`, { signal })
}

export function getCategories(signal?: AbortSignal): Promise<Category[]> {
  return request<Category[]>('/categories/', { signal })
}

export function getImageUrl(path: string): string {
  if (!path || /^https?:\/\//i.test(path) || /^\/(bikes|scooters|agencies)\//.test(path)) return path
  const apiUrl = import.meta.env.VITE_API_URL
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) return new URL(path, apiUrl).href
  return path
}

export function formatDailyPrice(amount: number): string {
  const value = new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 2 }).format(amount)
  return `${value} DT`
}

export function vehicleTypeLabel(type: Vehicle['vehicle_type']): string {
  return type === 'bike' ? 'Vélo électrique' : 'Trottinette électrique'
}
