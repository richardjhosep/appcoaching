import type { ResponsabilidadInput } from '../api/descriptorCargo'

/**
 * Convierte lo que se copia desde Excel (celdas separadas por tabulador, filas por salto de línea;
 * las celdas con saltos de línea internos vienen entre comillas) en filas de responsabilidades:
 * columna 1 = Acción (¿qué hace?), 2 = Resultado esperado (¿para qué?), 3 = Tareas (¿cómo lo hace?).
 * Si la primera fila es el encabezado, se descarta. Una columna numérica inicial ("1", "2"…) se ignora.
 */
export function parsearTablaPegada(texto: string): ResponsabilidadInput[] {
  const filas: string[][] = []
  let fila: string[] = []
  let celda = ''
  let entreComillas = false
  const cierraCelda = () => {
    fila.push(celda)
    celda = ''
  }
  const cierraFila = () => {
    cierraCelda()
    filas.push(fila)
    fila = []
  }
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (entreComillas) {
      if (c === '"' && texto[i + 1] === '"') {
        celda += '"'
        i++
      } else if (c === '"') {
        entreComillas = false
      } else {
        celda += c
      }
    } else if (c === '"' && celda === '') {
      entreComillas = true
    } else if (c === '\t') {
      cierraCelda()
    } else if (c === '\n') {
      cierraFila()
    } else if (c !== '\r') {
      celda += c
    }
  }
  if (celda !== '' || fila.length > 0) cierraFila()

  const noVacias = filas.map((f) => f.map((c) => c.trim())).filter((f) => f.some((c) => c !== ''))
  // Encabezado: cualquier celda de la primera fila que diga "Acción(es)" o "¿Qué hace?".
  const esEncabezado = noVacias.length > 0 && noVacias[0].some((c) => /^acci[oó]n(es)?\b|qu[eé] hace/i.test(c))
  const sinEncabezado = (esEncabezado ? noVacias.slice(1) : noVacias).map((f) =>
    /^\d+$/.test(f[0]) && f.length > 1 ? f.slice(1) : f,
  )
  return sinEncabezado
    .filter((f) => f[0])
    .map((f) => ({ accion: f[0], resultadoEsperado: f[1] ?? '', tareas: f[2] ?? '' }))
}
