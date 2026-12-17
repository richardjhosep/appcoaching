import { apiRequest } from './client'

export interface Checkin {
  id: string
  valor: number
  createdAt: string
}

export interface MisCheckins {
  estaSemana: Checkin | null
  historial: Checkin[]
  /** ¿Su coach puede verlos? Lo decide el coachee. */
  compartido: boolean
}

export interface CheckinsParaCoach {
  compartido: boolean
  historial: Checkin[]
}

export function getMisCheckins(): Promise<MisCheckins> {
  return apiRequest<MisCheckins>('/checkins/mios')
}

export function registrarCheckin(valor: number): Promise<Checkin> {
  return apiRequest<Checkin>('/checkins', { method: 'POST', body: { valor } })
}

export function compartirCheckins(compartir: boolean): Promise<{ compartido: boolean }> {
  return apiRequest<{ compartido: boolean }>('/checkins/compartir', { method: 'PATCH', body: { compartir } })
}

export function getCheckinsDeCoachee(coacheeId: string): Promise<CheckinsParaCoach> {
  return apiRequest<CheckinsParaCoach>(`/checkins/coachee/${coacheeId}`)
}
