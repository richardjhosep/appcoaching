import { describe, it, expect } from 'vitest'
import { cuandoEsSesion } from './proximaSesion'

const ahora = new Date(2026, 11, 14, 22, 0) // 14-dic, 22:00 hora local

describe('cuandoEsSesion', () => {
  it('dice "hoy" para el mismo día', () => {
    expect(cuandoEsSesion(new Date(2026, 11, 14, 23, 30).toISOString(), ahora)).toBe('hoy')
  })
  it('dice "mañana" por día de calendario, aunque falten menos de 24 h', () => {
    expect(cuandoEsSesion(new Date(2026, 11, 15, 8, 0).toISOString(), ahora)).toBe('mañana')
  })
  it('dice "en N días" dentro de la semana', () => {
    expect(cuandoEsSesion(new Date(2026, 11, 17, 10, 0).toISOString(), ahora)).toBe('en 3 días')
  })
  it('usa la fecha cuando falta una semana o más', () => {
    expect(cuandoEsSesion(new Date(2026, 11, 28, 10, 0).toISOString(), ahora)).toContain('28')
  })
})
