import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DescriptorCargo } from './entities/descriptor-cargo.entity';
import { ResponsabilidadCargo } from './entities/responsabilidad-cargo.entity';
import { AutoevaluacionResponsabilidad } from './entities/autoevaluacion-responsabilidad.entity';
import { GuardarDescriptorDto } from './dto/guardar-descriptor.dto';
import { AutoevaluarDto } from './dto/autoevaluar.dto';
import { NIVELES_CUMPLIMIENTO } from './niveles';
import { CoacheesService } from '../coachees/coachees.service';

export interface AutoevaluacionVista {
  nivel: number;
  comentario: string | null;
  fecha: string;
}

export interface ResponsabilidadVista {
  id: string;
  orden: number;
  accion: string;
  resultadoEsperado: string;
  tareas: string;
  // La más reciente, y el historial completo (de más nueva a más antigua).
  ultima: AutoevaluacionVista | null;
  historial: AutoevaluacionVista[];
}

export interface DescriptorVista {
  puesto: string | null;
  codigo: string | null;
  version: string | null;
  mision: string | null;
  niveles: Record<number, string>;
  responsabilidades: ResponsabilidadVista[];
}

@Injectable()
export class DescriptorCargoService {
  constructor(
    @InjectRepository(DescriptorCargo)
    private readonly descriptores: Repository<DescriptorCargo>,
    @InjectRepository(ResponsabilidadCargo)
    private readonly responsabilidades: Repository<ResponsabilidadCargo>,
    @InjectRepository(AutoevaluacionResponsabilidad)
    private readonly autoevaluaciones: Repository<AutoevaluacionResponsabilidad>,
    private readonly coachees: CoacheesService,
  ) {}

  // El coachee siempre se resuelve desde el JWT, nunca desde un parámetro.
  private async coacheeIdDe(actorUserId: string): Promise<string> {
    const coachee = await this.coachees.findByUserId(actorUserId);
    if (!coachee) {
      throw new NotFoundException('Perfil de coachee no encontrado.');
    }
    return coachee.id;
  }

  /** `null` si el coachee todavía no tiene descriptor cargado. */
  async obtener(coacheeId: string): Promise<DescriptorVista | null> {
    const descriptor = await this.descriptores.findOne({
      where: { coacheeId },
    });
    if (!descriptor) return null;
    const filas = await this.responsabilidades.find({
      where: { descriptorId: descriptor.id },
      order: { orden: 'ASC' },
    });
    const evaluaciones = filas.length
      ? await this.autoevaluaciones.find({
          where: { responsabilidadId: In(filas.map((f) => f.id)) },
          order: { createdAt: 'DESC' },
        })
      : [];
    return {
      puesto: descriptor.puesto,
      codigo: descriptor.codigo,
      version: descriptor.version,
      mision: descriptor.mision,
      niveles: NIVELES_CUMPLIMIENTO,
      responsabilidades: filas.map((f) => {
        const historial = evaluaciones
          .filter((e) => e.responsabilidadId === f.id)
          .map((e) => ({
            nivel: e.nivel,
            comentario: e.comentario,
            fecha: e.createdAt.toISOString(),
          }));
        return {
          id: f.id,
          orden: f.orden,
          accion: f.accion,
          resultadoEsperado: f.resultadoEsperado,
          tareas: f.tareas,
          ultima: historial[0] ?? null,
          historial,
        };
      }),
    };
  }

  obtenerPropio(actorUserId: string): Promise<DescriptorVista | null> {
    return this.coacheeIdDe(actorUserId).then((id) => this.obtener(id));
  }

  /**
   * Reemplaza el descriptor completo. Las filas que llegan con `id` se actualizan y conservan sus
   * autoevaluaciones; las que ya no llegan se eliminan (con su historial); las sin `id` son nuevas.
   */
  async guardar(
    coacheeId: string,
    dto: GuardarDescriptorDto,
  ): Promise<DescriptorVista> {
    if (!(await this.coachees.exists(coacheeId))) {
      throw new NotFoundException('Coachee no encontrado.');
    }
    let descriptor = await this.descriptores.findOne({ where: { coacheeId } });
    const datos = {
      puesto: dto.puesto?.trim() || null,
      codigo: dto.codigo?.trim() || null,
      version: dto.version?.trim() || null,
      mision: dto.mision?.trim() || null,
    };
    descriptor = descriptor
      ? await this.descriptores.save({ ...descriptor, ...datos })
      : await this.descriptores.save(
          this.descriptores.create({ coacheeId, ...datos }),
        );

    const existentes = await this.responsabilidades.find({
      where: { descriptorId: descriptor.id },
    });
    const idsExistentes = new Set(existentes.map((e) => e.id));
    const idsRecibidos = new Set(
      dto.responsabilidades.map((r) => r.id).filter((id): id is string => !!id),
    );
    const aEliminar = existentes.filter((e) => !idsRecibidos.has(e.id));
    if (aEliminar.length) await this.responsabilidades.remove(aEliminar);

    for (const [i, r] of dto.responsabilidades.entries()) {
      const base = {
        descriptorId: descriptor.id,
        orden: i + 1,
        accion: r.accion.trim(),
        resultadoEsperado: r.resultadoEsperado?.trim() ?? '',
        tareas: r.tareas?.trim() ?? '',
      };
      // Un id que no pertenece a este descriptor se trata como fila nueva (nunca se edita ajena).
      if (r.id && idsExistentes.has(r.id)) {
        await this.responsabilidades.update(r.id, base);
      } else {
        await this.responsabilidades.save(this.responsabilidades.create(base));
      }
    }
    return (await this.obtener(coacheeId))!;
  }

  async autoevaluar(
    actorUserId: string,
    responsabilidadId: string,
    dto: AutoevaluarDto,
  ): Promise<DescriptorVista> {
    const coacheeId = await this.coacheeIdDe(actorUserId);
    const descriptor = await this.descriptores.findOne({
      where: { coacheeId },
    });
    const responsabilidad = descriptor
      ? await this.responsabilidades.findOne({
          where: { id: responsabilidadId, descriptorId: descriptor.id },
        })
      : null;
    // Solo sobre una fila de SU descriptor.
    if (!responsabilidad) {
      throw new NotFoundException('Responsabilidad no encontrada.');
    }
    await this.autoevaluaciones.save(
      this.autoevaluaciones.create({
        responsabilidadId,
        nivel: dto.nivel,
        comentario: dto.comentario?.trim() || null,
      }),
    );
    return (await this.obtener(coacheeId))!;
  }
}
