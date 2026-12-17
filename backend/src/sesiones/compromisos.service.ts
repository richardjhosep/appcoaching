import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { CompromisoCoachee } from './entities/compromiso-coachee.entity';
import { CoacheesService } from '../coachees/coachees.service';

const MAX_TEXTO = 300;
const MAX_ABIERTOS = 12;

/** Cada línea no vacía del cuadro de compromisos es un compromiso (sin viñetas ni duplicados). */
export function lineasDeCompromisos(texto: string): string[] {
  const vistas = new Set<string>();
  const lineas: string[] = [];
  for (const cruda of texto.split(/\r?\n/)) {
    const linea = cruda
      .replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '')
      .trim()
      .slice(0, MAX_TEXTO);
    if (linea && !vistas.has(linea)) {
      vistas.add(linea);
      lineas.push(linea);
    }
  }
  return lineas;
}

export interface MisCompromisos {
  abiertos: CompromisoCoachee[];
  cumplidos: number;
}

@Injectable()
export class CompromisosService {
  constructor(
    @InjectRepository(CompromisoCoachee)
    private readonly compromisos: Repository<CompromisoCoachee>,
    private readonly coachees: CoacheesService,
  ) {}

  /**
   * Deja los compromisos de la sesión iguales a las líneas del texto: conserva el estado
   * "cumplido" de los que no cambiaron, crea los nuevos y elimina los que ya no están.
   */
  async sincronizar(
    coacheeId: string,
    sesionId: string,
    texto: string,
  ): Promise<void> {
    const lineas = lineasDeCompromisos(texto);
    const existentes = await this.compromisos.find({ where: { sesionId } });
    const porTexto = new Map(existentes.map((c) => [c.texto, c]));

    const sobrantes = existentes.filter((c) => !lineas.includes(c.texto));
    if (sobrantes.length) {
      await this.compromisos.delete({ id: In(sobrantes.map((c) => c.id)) });
    }
    const nuevos = lineas
      .filter((l) => !porTexto.has(l))
      .map((l) =>
        this.compromisos.create({
          coacheeId,
          sesionId,
          texto: l,
          fechaLimite: null,
          cumplidoEn: null,
        }),
      );
    if (nuevos.length) await this.compromisos.save(nuevos);
  }

  private async resolveCoacheeId(userId: string): Promise<string> {
    const coachee = await this.coachees.findByUserId(userId);
    if (!coachee) throw new NotFoundException('Coachee no encontrado');
    return coachee.id;
  }

  async mios(userId: string): Promise<MisCompromisos> {
    const coacheeId = await this.resolveCoacheeId(userId);
    const [abiertos, cumplidos] = await Promise.all([
      this.compromisos.find({
        where: { coacheeId, cumplidoEn: IsNull() },
        order: { createdAt: 'DESC' },
        take: MAX_ABIERTOS,
      }),
      this.compromisos.count({
        where: { coacheeId, cumplidoEn: Not(IsNull()) },
      }),
    ]);
    return { abiertos, cumplidos };
  }

  async marcar(
    userId: string,
    id: string,
    cumplido: boolean,
  ): Promise<CompromisoCoachee> {
    const coacheeId = await this.resolveCoacheeId(userId);
    const compromiso = await this.compromisos.findOne({
      where: { id, coacheeId },
    });
    if (!compromiso) throw new NotFoundException('Compromiso no encontrado');
    compromiso.cumplidoEn = cumplido ? new Date() : null;
    return this.compromisos.save(compromiso);
  }
}
