import { describe, it, expect } from 'vitest'
import { hitosCoachee } from './hitos'

const vacio = { sesionesRealizadas: 0, planEstado: null, apuntes: 0, quizzesRespondidos: 0, sesionesConCompromisos: 0 } as const

describe('hitosCoachee', () => {
  it('sin actividad no hay ningún hito logrado', () => {
    expect(hitosCoachee(vacio).every((h) => !h.logrado)).toBe(true)
  })
  it('marca cada hito según sus datos reales', () => {
    const h = Object.fromEntries(
      hitosCoachee({ sesionesRealizadas: 5, planEstado: 'aprobado', apuntes: 2, quizzesRespondidos: 1, sesionesConCompromisos: 1 }).map((x) => [x.id, x.logrado]),
    )
    expect(h).toEqual({ 'primera-sesion': true, 'plan-enviado': true, 'primer-apunte': true, compromisos: true, 'cinco-sesiones': true, 'primer-quiz': true })
  })
  it('un plan sin enviar no cuenta como plan en marcha', () => {
    expect(hitosCoachee({ ...vacio, planEstado: 'sin_enviar' }).find((x) => x.id === 'plan-enviado')!.logrado).toBe(false)
  })
  it('muestra el avance hacia la constancia', () => {
    expect(hitosCoachee({ ...vacio, sesionesRealizadas: 3 }).find((x) => x.id === 'cinco-sesiones')!.detalle).toBe('Llevas 3 de 5 sesiones.')
  })
})
