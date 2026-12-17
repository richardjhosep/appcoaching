import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { CheckinSemanal } from './entities/checkin-semanal.entity';
import { CoacheesService } from '../coachees/coachees.service';
import { Coachee } from '../coachees/entities/coachee.entity';
import type { AuthenticatedUser } from '../auth/auth.types';
import {
  fechaSimpleHoyChile,
  inicioDelDiaChileAUtc,
} from '../common/chile-time.util';

const HISTORIAL = 12;

/** Lunes 00:00 (hora de Chile) de la semana de `ahora`, como instante UTC. */
export function inicioDeSemanaChile(ahora: Date = new Date()): Date {
  const hoy = fechaSimpleHoyChile(ahora);
  const diaSemana = new Date(`${hoy}T00:00:00Z`).getUTCDay(); // 0 = domingo
  const atras = (diaSemana + 6) % 7;
  const lunes = new Date(`${hoy}T00:00:00Z`);
  lunes.setUTCDate(lunes.getUTCDate() - atras);
  return inicioDelDiaChileAUtc(lunes.toISOString().slice(0, 10));
}

export interface MisCheckins {
  /** El de esta semana, si ya lo registró. */
  estaSemana: CheckinSemanal | null;
  /** Los últimos, del más antiguo al más reciente (listos para graficar). */
  historial: CheckinSemanal[];
  /** ¿Su coach puede ver estos check-ins? Lo decide el propio coachee. */
  compartido: boolean;
}

export interface CheckinsParaCoach {
  compartido: boolean;
  /** Vacío mientras el coachee no lo haya compartido. */
  historial: CheckinSemanal[];
}

@Injectable()
export class CheckinsService {
  constructor(
    @InjectRepository(CheckinSemanal)
    private readonly checkins: Repository<CheckinSemanal>,
    private readonly coachees: CoacheesService,
  ) {}

  private async resolveCoachee(userId: string): Promise<Coachee> {
    const coachee = await this.coachees.findByUserId(userId);
    if (!coachee) throw new NotFoundException('Coachee no encontrado');
    return coachee;
  }

  private async resolveCoacheeId(userId: string): Promise<string> {
    return (await this.resolveCoachee(userId)).id;
  }

  async compartir(
    userId: string,
    compartir: boolean,
  ): Promise<{ compartido: boolean }> {
    const coacheeId = await this.resolveCoacheeId(userId);
    await this.coachees.setCompartirCheckins(coacheeId, compartir);
    return { compartido: compartir };
  }

  /** Lo que ve el coach: nada hasta que el coachee lo comparta. */
  async paraCoach(
    coacheeId: string,
    actor: AuthenticatedUser,
  ): Promise<CheckinsParaCoach> {
    const coachee = await this.coachees.findOneForActor(coacheeId, actor);
    if (!coachee.compartirCheckinsConCoach) {
      return { compartido: false, historial: [] };
    }
    const recientes = await this.checkins.find({
      where: { coacheeId },
      order: { createdAt: 'DESC' },
      take: HISTORIAL,
    });
    return { compartido: true, historial: [...recientes].reverse() };
  }

  async mios(userId: string, ahora: Date = new Date()): Promise<MisCheckins> {
    const { id: coacheeId, compartirCheckinsConCoach } =
      await this.resolveCoachee(userId);
    const recientes = await this.checkins.find({
      where: { coacheeId },
      order: { createdAt: 'DESC' },
      take: HISTORIAL,
    });
    const desde = inicioDeSemanaChile(ahora);
    return {
      estaSemana: recientes.find((c) => c.createdAt >= desde) ?? null,
      historial: [...recientes].reverse(),
      compartido: compartirCheckinsConCoach === true,
    };
  }

  /** Un check-in por semana: si ya hay uno, el nuevo valor lo corrige. */
  async registrar(
    userId: string,
    valor: number,
    ahora: Date = new Date(),
  ): Promise<CheckinSemanal> {
    const coacheeId = await this.resolveCoacheeId(userId);
    const existente = await this.checkins.findOne({
      where: {
        coacheeId,
        createdAt: MoreThanOrEqual(inicioDeSemanaChile(ahora)),
      },
      order: { createdAt: 'DESC' },
    });
    if (existente) {
      existente.valor = valor;
      return this.checkins.save(existente);
    }
    return this.checkins.save(this.checkins.create({ coacheeId, valor }));
  }
}
