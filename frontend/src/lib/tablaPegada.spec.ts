import { describe, it, expect } from 'vitest'
import { parsearTablaPegada } from './tablaPegada'

describe('parsearTablaPegada', () => {
  it('reads three tab-separated columns into accion / resultado / tareas', () => {
    const filas = parsearTablaPegada('Gestionar la flota\tCumplir el programa\tPlanificar\nLiderar al personal\tControlar la accidentabilidad\tEnseñar')
    expect(filas).toEqual([
      { accion: 'Gestionar la flota', resultadoEsperado: 'Cumplir el programa', tareas: 'Planificar' },
      { accion: 'Liderar al personal', resultadoEsperado: 'Controlar la accidentabilidad', tareas: 'Enseñar' },
    ])
  })

  it('drops the header row and a leading number column', () => {
    const filas = parsearTablaPegada('N°\tAcciones ¿Qué hace?\tResultado\tTareas\n1\tGestionar\tCumplir\tPlanificar')
    expect(filas).toEqual([{ accion: 'Gestionar', resultadoEsperado: 'Cumplir', tareas: 'Planificar' }])
    const conEncabezado = parsearTablaPegada('Acción\tResultado\tTareas\nGestionar\tCumplir\tPlanificar')
    expect(conEncabezado).toEqual([{ accion: 'Gestionar', resultadoEsperado: 'Cumplir', tareas: 'Planificar' }])
  })

  it('keeps multi-line cells that Excel wraps in quotes', () => {
    const texto = 'Gestionar\tCumplir\t"Planificar trabajos\nDefinir el plan\n""Anual"""\nLiderar\tControlar\tEnseñar'
    const filas = parsearTablaPegada(texto)
    expect(filas).toHaveLength(2)
    expect(filas[0].tareas).toBe('Planificar trabajos\nDefinir el plan\n"Anual"')
    expect(filas[1].accion).toBe('Liderar')
  })

  it('skips blank rows and tolerates missing columns and Windows line endings', () => {
    const filas = parsearTablaPegada('Solo acción\r\n\r\n\tsin acción\tx\r\nOtra\tResultado')
    expect(filas).toEqual([
      { accion: 'Solo acción', resultadoEsperado: '', tareas: '' },
      { accion: 'Otra', resultadoEsperado: 'Resultado', tareas: '' },
    ])
  })

  it('returns nothing for empty input', () => {
    expect(parsearTablaPegada('  \n ')).toEqual([])
  })
})
