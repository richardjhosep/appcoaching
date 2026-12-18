import { ApiError } from '../api/client'
import type { SeguimientoPersona } from '../api/negocio'
import type { CoacheeListItem } from '../api/coachees'

// Ayuda para los specs del portal de empresa: el backend agrupa plan + ciclos + avance +
// próxima sesión + retroalimentación de todo el equipo en una sola respuesta
// (`getSeguimientoEquipo`). Estos specs ya mockean cada consulta por persona, así que acá se
// reconstruye esa respuesta a partir de ellas, con la misma tolerancia que el servidor: un 404
// de "sin plan" es un dato (null) y cualquier otro fallo marca a la persona como incompleta.
interface Fuentes {
  listCoachees: () => Promise<CoacheeListItem[]>
  plan: (id: string) => Promise<SeguimientoPersona['plan']>
  ciclos: (id: string) => Promise<SeguimientoPersona['ciclos']>
  avance?: (id: string) => Promise<{ avance: number | null }>
  proxima?: (id: string) => Promise<SeguimientoPersona['proximaSesion']>
  retro?: (id: string) => Promise<SeguimientoPersona['retroalimentaciones']>
}

export function simularSeguimiento(f: Fuentes) {
  return async (): Promise<SeguimientoPersona[]> => {
    const coachees = await f.listCoachees()
    return Promise.all(
      coachees.map(async (c) => {
        let incompleto = false
        const tolerar = async <T>(fn: (() => Promise<T>) | undefined, vacio: T): Promise<T> => {
          if (!fn) return vacio
          try {
            return (await fn()) ?? vacio
          } catch (err) {
            if (!(err instanceof ApiError && err.status === 404)) incompleto = true
            return vacio
          }
        }
        const [plan, ciclos, avance, proximaSesion, retroalimentaciones] = await Promise.all([
          tolerar(() => f.plan(c.id), null),
          tolerar(() => f.ciclos(c.id), []),
          tolerar(f.avance ? () => f.avance!(c.id) : undefined, { avance: null }),
          tolerar(f.proxima ? () => f.proxima!(c.id) : undefined, null),
          tolerar(f.retro ? () => f.retro!(c.id) : undefined, []),
        ])
        return { coacheeId: c.id, plan, ciclos, avance: avance.avance, proximaSesion, retroalimentaciones, incompleto }
      }),
    )
  }
}
