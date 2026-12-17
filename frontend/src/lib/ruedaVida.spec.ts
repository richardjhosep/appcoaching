import { describe, it, expect } from 'vitest'
import { cambios, extremos, promedioRueda } from './ruedaVida'

const rueda = (puntajes: Record<string, number>) => ({ id: 'x', puntajes, createdAt: '2026-12-01T00:00:00Z' })

describe('ruedaVida', () => {
  it('promedia con un decimal', () => {
    expect(promedioRueda({ a: 5, b: 6, c: 8 })).toBe(6.3)
    expect(promedioRueda({})).toBe(0)
  })
  it('encuentra el área más baja y la más alta', () => {
    expect(extremos({ Salud: 4, Carrera: 9, Ocio: 6 })).toEqual({ baja: 'Salud', alta: 'Carrera' })
    expect(extremos({})).toBeNull()
  })
  it('calcula el cambio contra la rueda anterior', () => {
    expect(cambios(rueda({ Salud: 7, Ocio: 4 }), rueda({ Salud: 5, Ocio: 6 }))).toEqual({ Salud: 2, Ocio: -2 })
    expect(cambios(rueda({ Salud: 7 }), undefined)).toBeNull()
  })
})
