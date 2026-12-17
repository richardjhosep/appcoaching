import { apiRequest } from './client'

export interface Compromiso {
  id: string
  sesionId: string
  texto: string
  cumplidoEn: string | null
  createdAt: string
}

export interface MisCompromisos {
  abiertos: Compromiso[]
  cumplidos: number
}

export function getMisCompromisos(): Promise<MisCompromisos> {
  return apiRequest<MisCompromisos>('/compromisos/mios')
}

export function marcarCompromiso(id: string, cumplido: boolean): Promise<Compromiso> {
  return apiRequest<Compromiso>(`/compromisos/${id}/cumplido`, { method: 'PATCH', body: { cumplido } })
}
