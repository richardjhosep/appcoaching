import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CoacheesService } from '../coachees/coachees.service';
import { PlanesDesarrolloService } from '../planes-desarrollo/planes-desarrollo.service';
import { CiclosService } from '../ciclos/ciclos.service';
import { SeguimientoService } from '../seguimiento/seguimiento.service';
import { SesionesService } from '../sesiones/sesiones.service';
import { RetroalimentacionService } from '../retroalimentacion/retroalimentacion.service';
import type { AuthenticatedUser } from '../auth/auth.types';

/** Cuántas personas se consultan a la vez: acota la carga sobre la base con equipos grandes. */
const CONCURRENCIA = 8;

/**
 * Seguimiento de todo el equipo de una empresa en UNA respuesta. Antes el portal pedía, por
 * cada coachee, plan + ciclos + avance + próxima sesión + retroalimentación (5 llamadas HTTP por persona: con 100
 * personas eran ~500 requests al abrir el Resumen, rozando el límite de la API). Acá se
 * reutilizan los mismos servicios, pero dentro del backend y con concurrencia acotada.
 */
@Injectable()
export class SeguimientoEquipoService {
  private readonly logger = new Logger(SeguimientoEquipoService.name);

  constructor(
    private readonly coachees: CoacheesService,
    private readonly planes: PlanesDesarrolloService,
    private readonly ciclos: CiclosService,
    private readonly seguimiento: SeguimientoService,
    private readonly sesiones: SesionesService,
    private readonly retroalimentacion: RetroalimentacionService,
  ) {}

  async deEmpresa(actor: AuthenticatedUser) {
    const equipo = await this.coachees.findAllForActor(actor);
    const filas: Awaited<ReturnType<typeof this.deCoachee>>[] = [];
    for (let i = 0; i < equipo.length; i += CONCURRENCIA) {
      const lote = equipo.slice(i, i + CONCURRENCIA);
      filas.push(...(await Promise.all(lote.map((c) => this.deCoachee(c.id)))));
    }
    return filas;
  }

  private async deCoachee(coacheeId: string) {
    let incompleto = false;
    // Un fallo puntual no tumba al resto del equipo: se marca `incompleto` y el portal no
    // afirma "al día" por esa persona. Un 404 de "sin plan" es un dato (null), no un fallo.
    const tolerar = async <T>(fn: () => Promise<T>, vacio: T): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        if (err instanceof NotFoundException) return vacio;
        incompleto = true;
        this.logger.warn(
          `Seguimiento incompleto de ${coacheeId}: ${(err as Error).message}`,
        );
        return vacio;
      }
    };

    const [plan, ciclos, avance, proximaSesion, retroalimentaciones] = await Promise.all([
      tolerar(() => this.planes.getByCoacheeId(coacheeId), null),
      tolerar(() => this.ciclos.findAllForCoachee(coacheeId), []),
      tolerar(() => this.seguimiento.avanceGeneralForCoachee(coacheeId), null),
      tolerar(() => this.sesiones.findProximaForCoacheeId(coacheeId), null),
      tolerar(() => this.retroalimentacion.listForCoachee(coacheeId), []),
    ]);
    return {
      coacheeId,
      plan,
      ciclos,
      avance,
      proximaSesion,
      retroalimentaciones,
      incompleto,
    };
  }
}
