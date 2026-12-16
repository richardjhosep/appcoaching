/**
 * Texto cercano para "cuándo es la próxima sesión": hoy / mañana / en N días, comparando días
 * de calendario (no bloques de 24 h), para que una sesión de mañana a las 08:00 diga "mañana"
 * también a las 22:00 de hoy.
 */
export function cuandoEsSesion(fechaHoraISO: string, ahora: Date = new Date()): string {
  const fecha = new Date(fechaHoraISO)
  const inicio = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const dias = Math.round((inicio(fecha) - inicio(ahora)) / 86_400_000)
  if (dias <= 0) return 'hoy'
  if (dias === 1) return 'mañana'
  if (dias < 7) return `en ${dias} días`
  return `el ${fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}`
}
