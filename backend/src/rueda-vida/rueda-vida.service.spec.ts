import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { RuedaVidaService, validarPuntajes } from './rueda-vida.service';
import { RuedaVida } from './entities/rueda-vida.entity';
import { AREAS_RUEDA } from './areas';
import { CoacheesService } from '../coachees/coachees.service';

const completos = (valor = 5) =>
  Object.fromEntries(AREAS_RUEDA.map((a) => [a, valor]));

describe('validarPuntajes', () => {
  it('acepta las 8 áreas con enteros de 1 a 10', () => {
    expect(validarPuntajes(completos(7))).toEqual(completos(7));
  });
  it('rechaza áreas que faltan o que sobran', () => {
    const { Salud: _salud, ...incompleto } = completos();
    void _salud;
    expect(() => validarPuntajes(incompleto)).toThrow(BadRequestException);
    expect(() => validarPuntajes({ ...completos(), Otra: 5 })).toThrow(
      BadRequestException,
    );
  });
  it.each([0, 11, 5.5, '7', null])('rechaza el puntaje %p', (malo) => {
    expect(() => validarPuntajes({ ...completos(), Salud: malo })).toThrow(
      BadRequestException,
    );
  });
});

describe('RuedaVidaService', () => {
  let repo: { find: jest.Mock; create: jest.Mock; save: jest.Mock };
  let coachees: { findByUserId: jest.Mock };
  let service: RuedaVidaService;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: unknown) => Promise.resolve(x)),
    };
    coachees = { findByUserId: jest.fn().mockResolvedValue({ id: 'c1' }) };
    service = new RuedaVidaService(
      repo as unknown as Repository<RuedaVida>,
      coachees as unknown as CoacheesService,
    );
  });

  it('guarda una rueda nueva para el coachee del token', async () => {
    await service.registrar('u1', completos(6));
    expect(coachees.findByUserId).toHaveBeenCalledWith('u1');
    expect(repo.save).toHaveBeenCalledWith({
      coacheeId: 'c1',
      puntajes: completos(6),
    });
  });

  it('no guarda nada si los puntajes son inválidos', async () => {
    await expect(service.registrar('u1', { Salud: 5 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('mias devuelve las áreas y el historial del coachee', async () => {
    repo.find.mockResolvedValue([{ id: 'r1' }]);
    await expect(service.mias('u1')).resolves.toEqual({
      areas: AREAS_RUEDA,
      ruedas: [{ id: 'r1' }],
    });
  });

  it('rechaza a un usuario sin coachee', async () => {
    coachees.findByUserId.mockResolvedValue(null);
    await expect(service.mias('u1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
