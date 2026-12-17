import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RuedaVida } from './entities/rueda-vida.entity';
import { AREAS_RUEDA } from './areas';
import { CoacheesService } from '../coachees/coachees.service';

const HISTORIAL = 10;

/** Exige exactamente las 8 áreas, cada una un entero de 1 a 10. Devuelve el objeto limpio. */
export function validarPuntajes(
  puntajes: Record<string, unknown>,
): Record<string, number> {
  const claves = Object.keys(puntajes);
  const faltan = AREAS_RUEDA.filter((a) => !(a in puntajes));
  const sobran = claves.filter(
    (c) => !(AREAS_RUEDA as readonly string[]).includes(c),
  );
  if (faltan.length || sobran.length) {
    throw new BadRequestException(
      `La rueda necesita exactamente estas áreas: ${AREAS_RUEDA.join(', ')}.`,
    );
  }
  const limpio: Record<string, number> = {};
  for (const area of AREAS_RUEDA) {
    const valor = puntajes[area];
    if (
      !Number.isInteger(valor) ||
      (valor as number) < 1 ||
      (valor as number) > 10
    ) {
      throw new BadRequestException(
        `El puntaje de "${area}" debe ser un número entero de 1 a 10.`,
      );
    }
    limpio[area] = valor as number;
  }
  return limpio;
}

@Injectable()
export class RuedaVidaService {
  constructor(
    @InjectRepository(RuedaVida)
    private readonly ruedas: Repository<RuedaVida>,
    private readonly coachees: CoacheesService,
  ) {}

  private async resolveCoacheeId(userId: string): Promise<string> {
    const coachee = await this.coachees.findByUserId(userId);
    if (!coachee) throw new NotFoundException('Coachee no encontrado');
    return coachee.id;
  }

  /** Las últimas ruedas, de la más reciente a la más antigua. */
  async mias(
    userId: string,
  ): Promise<{ areas: readonly string[]; ruedas: RuedaVida[] }> {
    const coacheeId = await this.resolveCoacheeId(userId);
    const ruedas = await this.ruedas.find({
      where: { coacheeId },
      order: { createdAt: 'DESC' },
      take: HISTORIAL,
    });
    return { areas: AREAS_RUEDA, ruedas };
  }

  async registrar(
    userId: string,
    puntajes: Record<string, unknown>,
  ): Promise<RuedaVida> {
    const limpio = validarPuntajes(puntajes);
    const coacheeId = await this.resolveCoacheeId(userId);
    return this.ruedas.save(
      this.ruedas.create({ coacheeId, puntajes: limpio }),
    );
  }
}
