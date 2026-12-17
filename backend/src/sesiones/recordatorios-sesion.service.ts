import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Repository } from 'typeorm';
import { Sesion } from './entities/sesion.entity';
import { Coachee } from '../coachees/entities/coachee.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { TipoNotificacion } from '../notificaciones/enums/tipo-notificacion.enum';
import { EmailService } from '../email/email.service';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import { AVISO_RECORDATORIO_SESION } from '../configuracion/configuracion.seed-data';

const HORAS_DE_ANTICIPACION = 24;
const CADA_MS = 60 * 60 * 1000;

/** "hoy a las 15:00" / "mañana a las 08:00", en hora de Chile. */
export function cuandoEsSesion(fechaHora: Date, ahora: Date): string {
  const zona = { timeZone: 'America/Santiago' } as const;
  const dia = (d: Date) => d.toLocaleDateString('en-CA', zona);
  const hora = fechaHora.toLocaleTimeString('es-CL', {
    ...zona,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${dia(fechaHora) === dia(ahora) ? 'hoy' : 'mañana'} a las ${hora}`;
}

/**
 * Avisa al coachee (campana + correo) cuando le faltan menos de 24 h para una sesión. Corre
 * cada hora dentro del propio proceso y marca la sesión para no avisar dos veces.
 */
@Injectable()
export class RecordatoriosSesionService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RecordatoriosSesionService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(Sesion) private readonly sesiones: Repository<Sesion>,
    @InjectRepository(Coachee) private readonly coachees: Repository<Coachee>,
    private readonly notificaciones: NotificacionesService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
    private readonly configuracion: ConfiguracionService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.ejecutar(), CADA_MS);
    this.timer.unref();
    // Un primer pase al arrancar recupera avisos que se perdieron con el servidor caído.
    setTimeout(() => void this.ejecutar(), 30_000).unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Devuelve cuántos recordatorios envió. Nunca lanza: un fallo no debe tumbar el proceso. */
  async ejecutar(ahora: Date = new Date()): Promise<number> {
    try {
      if (!(await this.configuracion.avisoActivo(AVISO_RECORDATORIO_SESION))) {
        return 0;
      }
      const hasta = new Date(
        ahora.getTime() + HORAS_DE_ANTICIPACION * 3_600_000,
      );
      const pendientes = await this.sesiones.find({
        where: {
          fechaHora: Between(ahora, hasta),
          recordatorioEnviadoEn: IsNull(),
        },
      });
      let enviados = 0;
      for (const sesion of pendientes) {
        if (await this.avisar(sesion, ahora)) enviados += 1;
      }
      return enviados;
    } catch (error) {
      this.logger.error(
        'No se pudieron enviar los recordatorios de sesión',
        error,
      );
      return 0;
    }
  }

  private async avisar(sesion: Sesion, ahora: Date): Promise<boolean> {
    try {
      const coachee = await this.coachees.findOne({
        where: { id: sesion.coacheeId },
        relations: { user: true },
      });
      if (!coachee?.user) return false;
      const cuando = cuandoEsSesion(sesion.fechaHora, ahora);
      await this.notificaciones.crear(
        coachee.userId,
        TipoNotificacion.SESION_PROXIMA,
        `Tu próxima sesión es ${cuando}.`,
        '/coachee/sesiones',
      );
      // Primero se marca: si el correo falla, la campana ya avisó y no se reintenta cada hora.
      await this.sesiones.update(sesion.id, { recordatorioEnviadoEn: ahora });
      await this.email
        .sendRecordatorioSesionProxima({
          to: coachee.user.email,
          nombreCoachee: coachee.nombre,
          cuando,
          verUrl: `${this.config.get<string>('frontendUrl')}/coachee/sesiones`,
        })
        .catch((error: unknown) =>
          this.logger.warn(
            `Correo de recordatorio no enviado: ${String(error)}`,
          ),
        );
      return true;
    } catch (error) {
      this.logger.error(`Recordatorio de la sesión ${sesion.id} falló`, error);
      return false;
    }
  }
}
