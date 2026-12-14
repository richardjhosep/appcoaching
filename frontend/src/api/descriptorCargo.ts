import { apiRequest } from './client'

export interface AutoevaluacionVista {
  nivel: number
  comentario: string | null
  fecha: string
}

export interface ResponsabilidadVista {
  id: string
  orden: number
  accion: string
  resultadoEsperado: string
  tareas: string
  ultima: AutoevaluacionVista | null
  historial: AutoevaluacionVista[]
}

export interface DescriptorVista {
  puesto: string | null
  codigo: string | null
  version: string | null
  mision: string | null
  /** Nombre de cada nivel de cumplimiento (1 a 5). */
  niveles: Record<number, string>
  responsabilidades: ResponsabilidadVista[]
}

export interface ResponsabilidadInput {
  id?: string
  accion: string
  resultadoEsperado?: string
  tareas?: string
}

export interface GuardarDescriptorInput {
  puesto?: string
  codigo?: string
  version?: string
  mision?: string
  responsabilidades: ResponsabilidadInput[]
}

export function getMiDescriptor(): Promise<DescriptorVista | null> {
  return apiRequest<DescriptorVista | null>('/descriptor-cargo/me')
}

export function autoevaluarResponsabilidad(
  responsabilidadId: string,
  input: { nivel: number; comentario?: string },
): Promise<DescriptorVista> {
  return apiRequest<DescriptorVista>(`/descriptor-cargo/me/responsabilidades/${responsabilidadId}/autoevaluacion`, {
    method: 'POST',
    body: input,
  })
}

export function getDescriptorDeCoachee(coacheeId: string): Promise<DescriptorVista | null> {
  return apiRequest<DescriptorVista | null>(`/descriptor-cargo/coachee/${coacheeId}`)
}

export function guardarDescriptorDeCoachee(coacheeId: string, input: GuardarDescriptorInput): Promise<DescriptorVista> {
  return apiRequest<DescriptorVista>(`/descriptor-cargo/coachee/${coacheeId}`, { method: 'PUT', body: input })
}
