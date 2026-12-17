import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { CompromisoCoachee } from './entities/compromiso-coachee.entity';
import { Sesion } from './entities/sesion.entity';
import { Coachee } from '../coachees/entities/coachee.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { TipoNotificacion } from '../notificaciones/enums/tipo-notificacion.enum';
import { EmailService } from '../email/email.service';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import {
  AVISO_RECORDATORIO_COMPROMISOS,
  AVISO_RESUMEN_SEMANAL,
} from '../configuracion/configuracion.seed-data';
import { inicioDeSemanaChile } from '../checkins/checkins.service';

const DIAS_ANTES_DE_PREGUNTAR = 7;
const HORA_DEL_RESUMEN = 8; // lunes 08:00, hora de Chile
const MAX_EN_CORREO = 3;
const CADA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;

export function fechaLarga(fecha: Date): string {
  return fecha.toLocaleString('es-CL', {
    timeZone: 'America/Santiago',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Dos avisos periódicos al coachee, cada uno con su interruptor en Configuración:
 *  - recordatorio de compromisos: pregunta por los abiertos hace más de 7 días (≤ 1 por semana);
 *  - resumen semanal: un correo por semana (desde el lunes 08:00 de Chile).
 * Corre cada hora dentro del proceso; las columnas `ultimo_*_en` del coachee evitan repetir.
 */
@Injectable()
export class AvisosSemanalesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AvisosSemanalesService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(CompromisoCoachee)
    private readonly compromisos: Repository<CompromisoCoachee>,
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
    setTimeout(() => void this.ejecutar(), 45_000).unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private verUrl(ruta: string): string {
    return `${this.config.get<string>('frontendUrl')}${ruta}`;
  }

  /** Nunca lanza: un fallo no debe tumbar el proceso. Devuelve cuántos avisos envió. */
  async ejecutar(
    ahora: Date = new Date(),
  ): Promise<{ compromisos: number; resumenes: number }> {
    const resultado = { compromisos: 0, resumenes: 0 };
    try {
      if (
        await this.configuracion.avisoActivo(AVISO_RECORDATORIO_COMPROMISOS)
      ) {
        resultado.compromisos = await this.recordarCompromisos(ahora);
      }
      if (await this.configuracion.avisoActivo(AVISO_RESUMEN_SEMANAL)) {
        resultado.resumenes = await this.enviarResumenes(ahora);
      }
    } catch (error) {
      this.logger.error('No se pudieron enviar los avisos semanales', error);
    }
    return resultado;
  }

  private async recordarCompromisos(ahora: Date): Promise<number> {
    const limite = new Date(ahora.getTime() - DIAS_ANTES_DE_PREGUNTAR * DIA_MS);
    const abiertos = await this.compromisos.find({
      where: { cumplidoEn: IsNull(), createdAt: LessThanOrEqual(limite) },
      relations: { coachee: { user: true } },
      order: { createdAt: 'ASC' },
    });
    const porCoachee = new Map<string, CompromisoCoachee[]>();
    for (const c of abiertos) {
      if (!c.coachee?.activo || !c.coachee.user) continue;
      const lista = porCoachee.get(c.coacheeId) ?? [];
      lista.push(c);
      porCoachee.set(c.coacheeId, lista);
    }

    let enviados = 0;
    for (const lista of porCoachee.values()) {
      const coachee = lista[0].coachee!;
      const ultimo = coachee.ultimoAvisoCompromisosEn;
      if (ultimo && ultimo.getTime() > limite.getTime()) continue;
      try {
        await this.notificaciones.crear(
          coachee.userId,
          TipoNotificacion.COMPROMISOS_PENDIENTES,
          '¿Cómo vas con lo que te propusiste? Tienes compromisos abiertos.',
          '/coachee/mi-aprendizaje',
        );
        // Se marca antes del correo: si el SMTP falla no se reintenta cada hora.
        await this.coachees.update(coachee.id, {
          ultimoAvisoCompromisosEn: ahora,
        });
        await this.email
          .sendRecordatorioCompromisos({
            to: coachee.user!.email,
            nombreCoachee: coachee.nombre,
            compromisos: lista.slice(0, MAX_EN_CORREO).map((c) => c.texto),
            verUrl: this.verUrl('/coachee/mi-aprendizaje'),
          })
          .catch((e: unknown) =>
            this.logger.warn(`Correo de compromisos no enviado: ${String(e)}`),
          );
        enviados += 1;
      } catch (error) {
        this.logger.error(`Aviso de compromisos de ${coachee.id} falló`, error);
      }
    }
    return enviados;
  }

  private async enviarResumenes(ahora: Date): Promise<number> {
    const desde = new Date(
      inicioDeSemanaChile(ahora).getTime() + HORA_DEL_RESUMEN * 3_600_000,
    );
    if (ahora.getTime() < desde.getTime()) return 0;

    const coachees = await this.coachees.find({
      where: { activo: true },
      relations: { user: true },
    });
    let enviados = 0;
    for (const coachee of coachees) {
      if (!coachee.user) continue;
      const ultimo = coachee.ultimoResumenSemanalEn;
      if (ultimo && ultimo.getTime() >= desde.getTime()) continue;
      try {
        // Solo a quien ya está en proceso: sin ninguna sesión no hay nada que resumir.
        const [proxima, tieneSesiones, abiertos] = await Promise.all([
          this.sesiones.findOne({
            where: { coacheeId: coachee.id, fechaHora: MoreThan(ahora) },
            order: { fechaHora: 'ASC' },
          }),
          this.sesiones.count({ where: { coacheeId: coachee.id } }),
          this.compromisos.find({
            where: { coacheeId: coachee.id, cumplidoEn: IsNull() },
            order: { createdAt: 'DESC' },
            take: MAX_EN_CORREO,
          }),
        ]);
        if (tieneSesiones === 0) continue;

        await this.coachees.update(coachee.id, {
          ultimoResumenSemanalEn: ahora,
        });
        await this.email
          .sendResumenSemanal({
            to: coachee.user.email,
            nombreCoachee: coachee.nombre,
            proximaSesion: proxima ? fechaLarga(proxima.fechaHora) : null,
            compromisosAbiertos: abiertos.map((c) => c.texto),
            verUrl: this.verUrl('/coachee/mi-aprendizaje'),
          })
          .catch((e: unknown) =>
            this.logger.warn(`Resumen semanal no enviado: ${String(e)}`),
          );
        enviados += 1;
      } catch (error) {
        this.logger.error(`Resumen semanal de ${coachee.id} falló`, error);
      }
    }
    return enviados;
  }
}
