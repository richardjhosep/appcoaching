import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CheckinsService, inicioDeSemanaChile } from './checkins.service';
import { CheckinSemanal } from './entities/checkin-semanal.entity';
import { CoacheesService } from '../coachees/coachees.service';

describe('inicioDeSemanaChile', () => {
  it('es el lunes 00:00 de Chile de esa semana', () => {
    // Miércoles 16-dic-2026, 10:00 en Chile (UTC-3) -> lunes 14-dic 00:00 Chile = 03:00 UTC.
    expect(
      inicioDeSemanaChile(new Date('2026-12-16T13:00:00Z')).toISOString(),
    ).toBe('2026-12-14T03:00:00.000Z');
  });
  it('un domingo pertenece a la semana que empezó el lunes anterior', () => {
    expect(
      inicioDeSemanaChile(new Date('2026-12-20T15:00:00Z')).toISOString(),
    ).toBe('2026-12-14T03:00:00.000Z');
  });
  it('el lunes mismo es el inicio', () => {
    expect(
      inicioDeSemanaChile(new Date('2026-12-14T15:00:00Z')).toISOString(),
    ).toBe('2026-12-14T03:00:00.000Z');
  });
});

describe('CheckinsService', () => {
  const ahora = new Date('2026-12-16T13:00:00Z');
  let repo: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let coachees: {
    findByUserId: jest.Mock;
    findOneForActor: jest.Mock;
    setCompartirCheckins: jest.Mock;
  };
  let service: CheckinsService;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: unknown) => Promise.resolve(x)),
    };
    coachees = {
      findByUserId: jest.fn().mockResolvedValue({ id: 'c1' }),
      findOneForActor: jest.fn().mockResolvedValue({
        id: 'c1',
        compartirCheckinsConCoach: false,
      }),
      setCompartirCheckins: jest.fn().mockResolvedValue(undefined),
    };
    service = new CheckinsService(
      repo as unknown as Repository<CheckinSemanal>,
      coachees as unknown as CoacheesService,
    );
  });

  it('rechaza a un usuario sin coachee', async () => {
    coachees.findByUserId.mockResolvedValue(null);
    await expect(service.mios('u1', ahora)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('mios: detecta el check-in de esta semana y ordena el historial para graficar', async () => {
    const reciente = {
      id: 'b',
      valor: 8,
      createdAt: new Date('2026-12-15T12:00:00Z'),
    };
    const antiguo = {
      id: 'a',
      valor: 6,
      createdAt: new Date('2026-12-08T12:00:00Z'),
    };
    repo.find.mockResolvedValue([reciente, antiguo]); // vienen del más nuevo al más viejo

    const r = await service.mios('u1', ahora);

    expect(r.estaSemana).toBe(reciente);
    expect(r.historial.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('mios: sin check-in esta semana devuelve null', async () => {
    repo.find.mockResolvedValue([
      { id: 'a', valor: 6, createdAt: new Date('2026-12-08T12:00:00Z') },
    ]);
    expect((await service.mios('u1', ahora)).estaSemana).toBeNull();
  });

  it('registrar: crea el de la semana', async () => {
    await service.registrar('u1', 7, ahora);
    expect(repo.save).toHaveBeenCalledWith({ coacheeId: 'c1', valor: 7 });
  });

  it('registrar: si ya hay uno esta semana, lo corrige en vez de duplicarlo', async () => {
    repo.findOne.mockResolvedValue({ id: 'x', valor: 5 });
    await service.registrar('u1', 9, ahora);
    expect(repo.save).toHaveBeenCalledWith({ id: 'x', valor: 9 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('compartir: guarda la decisión del coachee del token', async () => {
    await expect(service.compartir('u1', true)).resolves.toEqual({
      compartido: true,
    });
    expect(coachees.setCompartirCheckins).toHaveBeenCalledWith('c1', true);
  });

  it('mios: informa si está compartido', async () => {
    coachees.findByUserId.mockResolvedValue({
      id: 'c1',
      compartirCheckinsConCoach: true,
    });
    expect((await service.mios('u1', ahora)).compartido).toBe(true);
  });

  describe('paraCoach', () => {
    const actor = { id: 'coach', role: 'coach' } as never;

    it('no entrega nada si el coachee no lo compartió', async () => {
      await expect(service.paraCoach('c1', actor)).resolves.toEqual({
        compartido: false,
        historial: [],
      });
      expect(repo.find).not.toHaveBeenCalled();
    });

    it('entrega el historial (antiguo→reciente) si lo compartió', async () => {
      coachees.findOneForActor.mockResolvedValue({
        id: 'c1',
        compartirCheckinsConCoach: true,
      });
      repo.find.mockResolvedValue([{ id: 'b' }, { id: 'a' }]);
      const r = await service.paraCoach('c1', actor);
      expect(r.compartido).toBe(true);
      expect(r.historial.map((c) => c.id)).toEqual(['a', 'b']);
    });
  });
});
