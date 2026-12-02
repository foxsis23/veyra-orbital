import type { CabinSlug } from './cabins'

export interface CabinAvailabilityDTO {
  slug: CabinSlug
  name: string
  priceFrom: number
  remaining: number
}

export interface MissionDTO {
  id: string
  code: string
  departureDate: string
  returnDate: string
  cabins: CabinAvailabilityDTO[]
}

export interface ReservationCreatedDTO {
  reference: string
  missionCode: string
  cabin: CabinSlug
  departureDate: string
}

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; fields?: Record<string, string> } }
