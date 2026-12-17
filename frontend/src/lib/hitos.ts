import type { EstadoPlan } from '../api/planesDesarrollo'

export interface Hito {
  id: string
  titulo: string
  /** Qué hay que hacer para lograrlo (pendiente) o qué se logró (hecho). */
  detalle: string
  logrado: boolean
}

export interface FuentesHitos {
  sesionesRealizadas: number
  planEstado: EstadoPlan | null
  apuntes: number
  quizzesRespondidos: number
  /** Compromisos que el coachee marcó como cumplidos. */
  compromisosCumplidos: number
}

/**
 * Reconocimientos del recorrido del coachee, derivados solo de datos reales (nada inventado):
 * sesiones realizadas, plan enviado, apuntes escritos y quizzes respondidos. Sobrio a propósito:
 * hitos de proceso, sin puntos ni rankings.
 */
export function hitosCoachee(f: FuentesHitos): Hito[] {
  const planEnviado = f.planEstado !== null && f.planEstado !== 'sin_enviar'
  return [
    {
      id: 'primera-sesion',
      titulo: 'Primera sesión',
      detalle: f.sesionesRealizadas >= 1 ? 'Diste el primer paso del proceso.' : 'Se desbloquea al completar tu primera sesión.',
      logrado: f.sesionesRealizadas >= 1,
    },
    {
      id: 'plan-enviado',
      titulo: 'Plan en marcha',
      detalle: planEnviado ? 'Ya definiste y enviaste tu plan de desarrollo.' : 'Define y envía tu plan de desarrollo.',
      logrado: planEnviado,
    },
    {
      id: 'primer-apunte',
      titulo: 'Primer aprendizaje',
      detalle: f.apuntes >= 1 ? 'Ya empezaste a registrar lo que aprendes.' : 'Escribe tu primer apunte en Aprender → Biblioteca.',
      logrado: f.apuntes >= 1,
    },
    {
      id: 'compromisos',
      titulo: 'Compromiso cumplido',
      detalle: f.compromisosCumplidos >= 1 ? `Llevas ${f.compromisosCumplidos} cumplido${f.compromisosCumplidos === 1 ? '' : 's'}.` : 'Marca tu primer compromiso como cumplido.',
      logrado: f.compromisosCumplidos >= 1,
    },
    {
      id: 'cinco-sesiones',
      titulo: 'Constancia',
      detalle: f.sesionesRealizadas >= 5 ? 'Cinco sesiones completadas.' : `Llevas ${Math.min(f.sesionesRealizadas, 5)} de 5 sesiones.`,
      logrado: f.sesionesRealizadas >= 5,
    },
    {
      id: 'primer-quiz',
      titulo: 'A prueba',
      detalle: f.quizzesRespondidos >= 1 ? 'Respondiste tu primer quiz.' : 'Responde tu primer quiz en Aprender → Quiz.',
      logrado: f.quizzesRespondidos >= 1,
    },
  ]
}
