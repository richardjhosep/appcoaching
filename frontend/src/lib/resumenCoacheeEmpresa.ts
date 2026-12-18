import type { PlanDesarrollo } from '../api/planesDesarrollo'
import type { Ciclo } from '../api/ciclos'
import type { Sesion } from '../api/sesiones'
import type { SeguimientoPersona } from '../api/negocio'

export type EstadoCoacheeEmpresa = 'sin_iniciar' | 'en_curso' | 'completado'

export interface ResumenCoacheeEmpresa {
  estado: EstadoCoacheeEmpresa
  avance: number | null
  competenciaNombre: string | null
  alertaPorVencer: boolean
  proximaSesionFecha: string | null
  // Riesgo distinto de "alertaPorVencer" (que avisa que el ciclo casi termina): un proceso
  // en curso, con sesiones pendientes, sin ninguna sesión agendada — nadie lo nota hasta que
  // ya perdió mucho tiempo. Un coachee puede tener ambas alertas a la vez.
  sinProximaSesion: boolean
}

export interface FuentesResumenCoachee {
  plan: PlanDesarrollo | null
  cicloActual: Ciclo | null
  ciclos: Ciclo[]
  avance: number | null
  proximaSesion: Sesion | null
}

/**
 * Estado derivado solo de datos que el backend ya calcula — no es una máquina de estados
 * nueva: un ciclo abierto manda ("en_curso"), si no hay ninguno pero sí hubo alguno cerrado
 * es "completado", y si nunca hubo ciclo es "sin_iniciar" (aunque ya exista un plan).
 */
export function resumirCoachee(fuentes: FuentesResumenCoachee): ResumenCoacheeEmpresa {
  const { plan, cicloActual, ciclos, avance, proximaSesion } = fuentes

  let estado: EstadoCoacheeEmpresa = 'sin_iniciar'
  if (cicloActual) {
    estado = 'en_curso'
  } else if (ciclos.some((c) => c.fechaCierre)) {
    estado = 'completado'
  }

  return {
    estado,
    avance,
    competenciaNombre: plan?.competencia?.nombre ?? null,
    alertaPorVencer: cicloActual?.alertaPorVencer ?? false,
    proximaSesionFecha: proximaSesion?.fechaHora ?? null,
    sinProximaSesion: !!cicloActual && cicloActual.sesionesRestantes > 0 && !proximaSesion,
  }
}

/**
 * Arma lo que muestra el portal de empresa para una persona a partir de su fila del
 * seguimiento del equipo. Si la fila no llegó (la llamada falló o la persona es nueva), se
 * trata como incompleta: no se afirma ni "al día" ni "sin sesión agendada".
 */
export function filaDesdeSeguimiento(s: SeguimientoPersona | undefined) {
  const ciclos = s?.ciclos ?? []
  const cicloActual = ciclos.find((c) => !c.fechaCierre) ?? null
  const incompleto = !s || s.incompleto
  const resumen = resumirCoachee({
    plan: s?.plan ?? null,
    cicloActual,
    ciclos,
    avance: s?.avance ?? null,
    proximaSesion: s?.proximaSesion ?? null,
  })
  // Sin poder confirmar la próxima sesión, "sin sesión agendada" sería un falso positivo.
  if (incompleto) resumen.sinProximaSesion = false
  return {
    resumen,
    ciclos,
    cicloActual,
    objetivoGeneral: s?.plan?.objetivoGeneral ?? null,
    retroalimentaciones: s?.retroalimentaciones ?? [],
    incompleto,
  }
}
