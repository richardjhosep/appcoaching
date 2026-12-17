import type { RuedaVida } from '../api/ruedaVida'

/** Promedio de los puntajes, con un decimal; 0 si no hay. */
export function promedioRueda(puntajes: Record<string, number>): number {
  const valores = Object.values(puntajes)
  if (!valores.length) return 0
  return Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 10) / 10
}

/** Área con el puntaje más bajo y más alto (la primera si hay empate), para el mensaje de lectura. */
export function extremos(puntajes: Record<string, number>): { baja: string; alta: string } | null {
  const pares = Object.entries(puntajes)
  if (!pares.length) return null
  const ordenados = [...pares].sort((a, b) => a[1] - b[1])
  return { baja: ordenados[0][0], alta: ordenados[ordenados.length - 1][0] }
}

/** Cambio por área entre la rueda actual y la anterior (positivo = mejoró). */
export function cambios(actual: RuedaVida, anterior: RuedaVida | undefined): Record<string, number> | null {
  if (!anterior) return null
  return Object.fromEntries(
    Object.entries(actual.puntajes).map(([area, valor]) => [area, valor - (anterior.puntajes[area] ?? valor)]),
  )
}
