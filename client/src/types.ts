export interface Category {
  slug: string
  label: string
}

export interface AgencySummary {
  slug: string
  name: string
  short_name: string
}

export interface Agency extends AgencySummary {
  id: string
  address: string
  phone: string
  opening_hours: string
  description: string
  image: string
  vehicles_count: number
}

export interface Vehicle {
  id: string
  slug: string
  name: string
  vehicle_type: 'bike' | 'scooter'
  category: Category
  agency: AgencySummary
  price_per_day_dt: number
  total_units: number
  range_km: number
  max_speed_kmh: number
  tag: string
  image: string
  description: string
  rating: number
  reviews_count: number
}

export interface VehicleDetail extends Vehicle {
  battery_capacity: string | null
  weight_kg: number | null
  motor: string | null
  brakes: string | null
  charge_time_h: number | null
  features: string[]
  included_accessories: string[]
}

export interface VehiclePage {
  count: number
  next: string | null
  previous: string | null
  results: Vehicle[]
}

export interface User {
  id: string
  email: string
  username: string
  phone: string
  city: string
  address: string
  date_joined: string
}

export interface AuthTokens {
  access: string
  refresh: string
}

export interface AuthSession extends AuthTokens {
  user: User
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  email: string
  username: string
  password: string
}

export interface UpdateProfilePayload {
  username?: string
  phone?: string
  city?: string
  address?: string
}

export interface CreateReservationRequest {
  vehicle: string
  start_date: string
  end_date: string
}

export type ReservationStatus = 'pending' | 'active' | 'completed' | 'cancelled'

export interface Reservation {
  id: string
  code: string
  vehicle: Pick<Vehicle, 'id' | 'slug' | 'name' | 'image'>
  agency: AgencySummary
  start_date: string
  end_date: string
  days: number
  total_dt: number
  status: ReservationStatus
  created_at: string
}

export interface ReservationStats {
  rides: number
  total_days: number
  total_dt: number
  co2_saved_kg: number
}

export type FieldErrors = Record<string, string[]>
