import { apiRequest } from './client'

export interface RuedaVida {
  id: string
  puntajes: Record<string, number>
  createdAt: string
}

export interface MisRuedas {
  areas: string[]
  /** De la más reciente a la más antigua. */
  ruedas: RuedaVida[]
}

export function getMisRuedas(): Promise<MisRuedas> {
  return apiRequest<MisRuedas>('/rueda-vida/mias')
}

export function registrarRueda(puntajes: Record<string, number>): Promise<RuedaVida> {
  return apiRequest<RuedaVida>('/rueda-vida', { method: 'POST', body: { puntajes } })
}
