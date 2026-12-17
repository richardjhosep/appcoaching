import { apiRequest } from './client'

export interface Checkin {
  id: string
  valor: number
  createdAt: string
}

export interface MisCheckins {
  estaSemana: Checkin | null
  historial: Checkin[]
}

export function getMisCheckins(): Promise<MisCheckins> {
  return apiRequest<MisCheckins>('/checkins/mios')
}

export function registrarCheckin(valor: number): Promise<Checkin> {
  return apiRequest<Checkin>('/checkins', { method: 'POST', body: { valor } })
}
