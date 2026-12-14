import { ConflictException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { SesionesService } from './sesiones.service';
import { Sesion } from './entities/sesion.entity';
import { MovimientoSesion } from './entities/movimiento-sesion.entity';
import { CicloCoaching } from '../ciclos/entities/ciclo-coaching.entity';
import { CoacheesService } from '../coachees/coachees.service';

type PartialSesion = Partial<Sesion>;
type PartialCiclo = Partial<CicloCoaching>;

describe('SesionesService', () => {
  let service: SesionesService;
  let repo: {
    findOne: jest.Mock<Promise<PartialSesion | null>, unknown[]>;
    find: jest.Mock<Promise<PartialSesion[]>, unknown[]>;
    create: jest.Mock<PartialSesion, [PartialSesion]>;
    save: jest.Mock<
      Promise<PartialSesion | PartialSesion[]>,
      [PartialSesion | PartialSesion[]]
    >;
    delete: jest.Mock<Promise<{ affected: number }>, unknown[]>;
    createQueryBuilder: jest.Mock;
  };
  let ciclosRepo: {
    findOne: jest.Mock<Promise<PartialCiclo | null>, unknown[]>;
  };
  let movimientosRepo: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
  };
  let coachees: {
    exists: jest.Mock<Promise<boolean>, [string]>;
    findByUserId: jest.Mock<Promise<PartialSesion | null>, [string]>;
  };

  beforeEach(() => {
    repo = {
      findOne: jest.fn<Promise<PartialSesion | null>, unknown[]>(),
      // Por defecto sin sesiones vecinas — así el chequeo de conflicto de horario que corre
      // dentro de create()/update() no rompe los tests que no lo están probando a propósito.
      find: jest
        .fn<Promise<PartialSesion[]>, unknown[]>()
        .mockResolvedValue([]),
      create: jest.fn((data: PartialSesion) => data),
      save: jest.fn((data: PartialSesion | PartialSesion[]) =>
        Array.isArray(data)
          ? Promise.resolve(data.map((d) => ({ id: 'generated-id', ...d })))
          : Promise.resolve({ id: 'generated-id', ...data }),
      ),
      delete: jest.fn<Promise<{ affected: number }>, unknown[]>(),
      createQueryBuilder: jest.fn(),
    };
    ciclosRepo = {
      findOne: jest
        .fn<Promise<PartialCiclo | null>, unknown[]>()
        .mockResolvedValue(null),
    };
    coachees = {
      exists: jest.fn<Promise<boolean>, [string]>(),
      findByUserId: jest.fn<Promise<PartialSesion | null>, [string]>(),
    };
    movimientosRepo = {
      create: jest.fn((data: Partial<MovimientoSesion>) => data),
      save: jest.fn((data: Partial<MovimientoSesion>) =>
        Promise.resolve({ id: 'mov-1', ...data }),
      ),
      find: jest.fn().mockResolvedValue([]),
    };
    service = new SesionesService(
      repo as unknown as Repository<Sesion>,
      ciclosRepo as unknown as Repository<CicloCoaching>,
      coachees as unknown as CoacheesService,
      movimientosRepo as unknown as Repository<MovimientoSesion>,
    );
  });

  describe('create', () => {
    it('rejects when the coachee does not exist', async () => {
      coachees.exists.mockResolvedValue(false);

      await expect(
        service.create({
          coacheeId: 'missing',
          fechaHora: '2026-08-01T15:00:00.000Z',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('creates a session for an existing coachee', async () => {
      coachees.exists.mockResolvedValue(true);

      const sesion = await service.create({
        coacheeId: 'coachee-1',
        fechaHora: '2026-08-01T15:00:00.000Z',
        linkVideollamada: 'https://meet.example.com/x',
      });

      expect(sesion.coacheeId).toBe('coachee-1');
      expect(sesion.linkVideollamada).toBe('https://meet.example.com/x');
      expect(sesion.cicloId).toBeNull();
    });

    it('links the session to the coachee open cycle, if any', async () => {
      coachees.exists.mockResolvedValue(true);
      ciclosRepo.findOne.mockResolvedValue({ id: 'ciclo-1' });

      const sesion = await service.create({
        coacheeId: 'coachee-1',
        fechaHora: '2026-08-01T15:00:00.000Z',
      });

      expect(sesion.cicloId).toBe('ciclo-1');
    });

    it('rejects when another session (any coachee) overlaps that time', async () => {
      coachees.exists.mockResolvedValue(true);
      repo.find.mockResolvedValue([
        { id: 'otra', fechaHora: new Date('2999-08-01T15:00:00.000Z') },
      ]);

      await expect(
        service.create({
          coacheeId: 'coachee-2',
          fechaHora: '2999-08-01T15:00:00.000Z',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('allows a session right after another one ends (no overlap)', async () => {
      coachees.exists.mockResolvedValue(true);
      repo.find.mockResolvedValue([
        { id: 'otra', fechaHora: new Date('2999-08-01T14:00:00.000Z') },
      ]);

      const sesion = await service.create({
        coacheeId: 'coachee-2',
        fechaHora: '2999-08-01T15:00:00.000Z',
      });

      expect(sesion.coacheeId).toBe('coachee-2');
    });

    it('does not block a past session registered by hand, even if it overlaps another', async () => {
      coachees.exists.mockResolvedValue(true);
      repo.find.mockResolvedValue([
        { id: 'otra', fechaHora: new Date('2026-08-01T15:00:00.000Z') },
      ]);

      const sesion = await service.create({
        coacheeId: 'coachee-2',
        fechaHora: '2026-08-01T15:00:00.000Z',
      });

      expect(sesion.coacheeId).toBe('coachee-2');
    });
  });

  describe('findOneOwnedByCoachee', () => {
    it('throws NotFoundException when the session does not belong to that coachee', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.findOneOwnedByCoachee('s1', 'coachee-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns the session when it belongs to that coachee', async () => {
      repo.findOne.mockResolvedValue({ id: 's1', coacheeId: 'coachee-1' });

      const sesion = await service.findOneOwnedByCoachee('s1', 'coachee-1');

      expect(sesion.id).toBe('s1');
    });
  });

  describe('findAllForCoachee', () => {
    it('strips notasPrivadas from every session', async () => {
      coachees.findByUserId.mockResolvedValue({ id: 'coachee-1' });
      repo.find.mockResolvedValue([
        {
          id: 's1',
          coacheeId: 'coachee-1',
          notasPrivadas: 'secret notes',
        },
      ]);

      const result = await service.findAllForCoachee('user-1');

      expect(result[0]).not.toHaveProperty('notasPrivadas');
    });

    it('throws NotFoundException when the actor has no coachee profile', async () => {
      coachees.findByUserId.mockResolvedValue(null);

      await expect(service.findAllForCoachee('user-x')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findProximaForCoachee', () => {
    it('returns null when there is no upcoming session', async () => {
      coachees.findByUserId.mockResolvedValue({ id: 'coachee-1' });
      repo.findOne.mockResolvedValue(null);

      const result = await service.findProximaForCoachee('user-1');

      expect(result).toBeNull();
    });

    it('strips notasPrivadas from the upcoming session', async () => {
      coachees.findByUserId.mockResolvedValue({ id: 'coachee-1' });
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        notasPrivadas: 'secret notes',
      });

      const result = await service.findProximaForCoachee('user-1');

      expect(result).not.toHaveProperty('notasPrivadas');
    });
  });

  describe('findProximaForCoacheeId', () => {
    it('queries directly by coacheeId, without resolving an actor', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        notasPrivadas: 'secret notes',
      });

      const result = await service.findProximaForCoacheeId('coachee-1');

      expect(coachees.findByUserId).not.toHaveBeenCalled();
      expect(result).not.toHaveProperty('notasPrivadas');
    });

    it('returns null when there is no upcoming session', async () => {
      repo.findOne.mockResolvedValue(null);

      const result = await service.findProximaForCoacheeId('coachee-1');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('applies only the given fields', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        linkVideollamada: 'old-link',
      });

      const updated = await service.update('s1', {
        linkVideollamada: 'new-link',
      });

      expect(updated.linkVideollamada).toBe('new-link');
    });

    it('logs a reagendamiento with old and new date, motivo and actor when fechaHora changes', async () => {
      const antes = new Date('2026-08-01T10:00:00.000Z');
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        fechaHora: antes,
      });

      await service.update(
        's1',
        {
          fechaHora: '2026-08-03T10:00:00.000Z',
          motivo: ' Viaje del coachee ',
        },
        { actorUserId: 'actor-1' },
      );

      expect(movimientosRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          sesionId: 's1',
          coacheeId: 'coachee-1',
          tipo: 'reagendada',
          fechaAnterior: antes,
          fechaNueva: new Date('2026-08-03T10:00:00.000Z'),
          motivo: 'Viaje del coachee',
          origen: 'coach',
          actorUserId: 'actor-1',
        }),
      );
    });

    it('does not log anything when the update does not change the date', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        fechaHora: new Date('2026-08-01T10:00:00.000Z'),
      });

      await service.update('s1', { fechaHora: '2026-08-01T10:00:00.000Z' });
      await service.update('s1', { linkVideollamada: 'https://x.cl' });

      expect(movimientosRepo.save).not.toHaveBeenCalled();
    });

    it('rejects moving fechaHora onto another session', async () => {
      repo.findOne.mockResolvedValue({ id: 's1', coacheeId: 'coachee-1' });
      repo.find.mockResolvedValue([
        { id: 'otra', fechaHora: new Date('2026-08-01T15:00:00.000Z') },
      ]);

      await expect(
        service.update('s1', { fechaHora: '2026-08-01T15:00:00.000Z' }),
      ).rejects.toThrow(ConflictException);
    });

    it('excludes the session being updated from its own conflict check', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        fechaHora: new Date('2026-08-01T10:00:00.000Z'),
      });
      repo.find.mockResolvedValue([
        { id: 's1', fechaHora: new Date('2026-08-01T15:00:00.000Z') },
      ]);

      const updated = await service.update('s1', {
        fechaHora: '2026-08-01T15:00:00.000Z',
      });

      expect(updated.fechaHora.toISOString()).toBe('2026-08-01T15:00:00.000Z');
    });
  });

  describe('findTodasConCoachee', () => {
    it('returns every session with the coachee relation loaded', async () => {
      repo.find.mockResolvedValue([
        { id: 's1', coachee: { id: 'coachee-1', nombre: 'Ana' } },
      ]);

      const result = await service.findTodasConCoachee();

      expect(repo.find).toHaveBeenCalledWith(
        expect.objectContaining({ relations: { coachee: true } }),
      );
      expect(result[0].coachee?.nombre).toBe('Ana');
    });
  });

  describe('findEnRangoConCoachee', () => {
    it('queries by fechaHora range with the coachee relation loaded', async () => {
      repo.find.mockResolvedValue([
        { id: 's1', coachee: { id: 'coachee-1', nombre: 'Ana' } },
      ]);
      const desde = new Date('2026-08-01T00:00:00.000Z');
      const hasta = new Date('2026-08-08T00:00:00.000Z');

      const result = await service.findEnRangoConCoachee(desde, hasta);

      expect(repo.find).toHaveBeenCalledWith(
        expect.objectContaining({ relations: { coachee: { empresa: true } } }),
      );
      expect(result[0].coachee?.nombre).toBe('Ana');
    });
  });

  describe('confirmar', () => {
    it('marca la sesión del coachee actor como confirmada', async () => {
      coachees.findByUserId.mockResolvedValue({ id: 'coachee-1' });
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'coachee-1',
        confirmada: false,
      });

      const result = await service.confirmar('s1', 'user-1');

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ confirmada: true }),
      );
      expect(result.confirmada).toBe(true);
    });

    it('throws NotFoundException when the actor has no coachee profile', async () => {
      coachees.findByUserId.mockResolvedValue(null);

      await expect(service.confirmar('s1', 'user-x')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when the session does not belong to that coachee', async () => {
      coachees.findByUserId.mockResolvedValue({ id: 'coachee-1' });
      repo.findOne.mockResolvedValue(null);

      await expect(service.confirmar('s1', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('movimientosDelMes', () => {
    it('returns the log with the coachee name, filtered by coachee and month', async () => {
      movimientosRepo.find.mockResolvedValue([
        {
          id: 'm1',
          coacheeId: 'c1',
          coachee: { nombre: 'Ana' },
          tipo: 'reagendada',
        },
      ]);

      const result = await service.movimientosDelMes('2026-11', 'c1');

      expect(result).toEqual([
        expect.objectContaining({ id: 'm1', coacheeNombre: 'Ana' }),
      ]);
      expect(movimientosRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ coacheeId: 'c1' }) as unknown,
          order: { createdAt: 'DESC' },
        }),
      );
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when the session does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('deletes only this session when aplicarASerie is not set', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        recurrenciaId: 'rec-1',
        fechaHora: new Date('2020-01-01T10:00:00.000Z'),
      });
      repo.delete.mockResolvedValue({ affected: 1 });

      const resultado = await service.remove('s1');

      expect(repo.delete).toHaveBeenCalledWith('s1');
      expect(resultado).toEqual({ eliminadas: 1 });
    });

    it('deletes this session even when aplicarASerie is set but it belongs to no serie', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        recurrenciaId: null,
        fechaHora: new Date('2020-01-01T10:00:00.000Z'),
      });
      repo.delete.mockResolvedValue({ affected: 1 });

      const resultado = await service.remove('s1', true);

      expect(repo.delete).toHaveBeenCalledWith('s1');
      expect(resultado).toEqual({ eliminadas: 1 });
    });

    it('logs a cancelación for a future session, but not for a past one', async () => {
      const futura = new Date(Date.now() + 24 * 60 * 60 * 1000);
      repo.findOne.mockResolvedValue({
        id: 's1',
        coacheeId: 'c1',
        recurrenciaId: null,
        fechaHora: futura,
      });
      repo.delete.mockResolvedValue({ affected: 1 });

      await service.remove('s1', false, 'actor-1');

      expect(movimientosRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: 'cancelada',
          coacheeId: 'c1',
          fechaAnterior: futura,
          fechaNueva: null,
          origen: 'coach',
          actorUserId: 'actor-1',
        }),
      );

      movimientosRepo.save.mockClear();
      repo.findOne.mockResolvedValue({
        id: 's2',
        coacheeId: 'c1',
        recurrenciaId: null,
        fechaHora: new Date('2020-01-01T10:00:00.000Z'),
      });
      await service.remove('s2');
      expect(movimientosRepo.save).not.toHaveBeenCalled();
    });

    it('deletes this session and its future serie-mates when aplicarASerie is set', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        recurrenciaId: 'rec-1',
        fechaHora: new Date('2020-01-01T10:00:00.000Z'),
      });
      const qb: Record<string, jest.Mock> = {};
      qb.delete = jest.fn(() => qb);
      qb.where = jest.fn(() => qb);
      qb.andWhere = jest.fn(() => qb);
      qb.execute = jest.fn().mockResolvedValue({ affected: 3 });
      repo.createQueryBuilder.mockReturnValue(qb);

      const resultado = await service.remove('s1', true);

      expect(qb.where).toHaveBeenCalledWith('recurrencia_id = :recurrenciaId', {
        recurrenciaId: 'rec-1',
      });
      expect(qb.andWhere).toHaveBeenCalledWith(
        '(fecha_hora > :ahora OR id = :id)',
        expect.objectContaining({ id: 's1' }),
      );
      expect(repo.delete).not.toHaveBeenCalled();
      expect(resultado).toEqual({ eliminadas: 3 });
    });
  });

  describe('crearSerie', () => {
    it('rejects when the coachee does not exist', async () => {
      coachees.exists.mockResolvedValue(false);

      await expect(
        service.crearSerie({
          coacheeId: 'missing',
          fechaHora: '2026-08-03T15:00:00.000Z',
          cantidadSesiones: 4,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('creates one session per week, all sharing a new recurrenciaId', async () => {
      coachees.exists.mockResolvedValue(true);

      const creadas = await service.crearSerie({
        coacheeId: 'coachee-1',
        fechaHora: '2026-08-03T15:00:00.000Z',
        cantidadSesiones: 3,
      });

      expect(creadas).toHaveLength(3);
      expect(creadas[0].fechaHora.toISOString()).toBe(
        '2026-08-03T15:00:00.000Z',
      );
      expect(creadas[1].fechaHora.toISOString()).toBe(
        '2026-08-10T15:00:00.000Z',
      );
      expect(creadas[2].fechaHora.toISOString()).toBe(
        '2026-08-17T15:00:00.000Z',
      );
      const idsRecurrencia = new Set(creadas.map((s) => s.recurrenciaId));
      expect(idsRecurrencia.size).toBe(1);
      expect([...idsRecurrencia][0]).toBeTruthy();
    });

    it('rejects the whole serie (creates nothing) if any occurrence conflicts', async () => {
      coachees.exists.mockResolvedValue(true);
      // La 2ª ocurrencia consultada (de 3) choca con una sesión ya agendada — el orden de
      // llamadas a `find` sigue el mismo orden en que crearSerie() genera las fechas.
      let llamada = 0;
      repo.find.mockImplementation(() => {
        llamada += 1;
        return Promise.resolve(
          llamada === 2
            ? [
                {
                  id: 'existente',
                  fechaHora: new Date('2026-08-10T15:00:00.000Z'),
                },
              ]
            : [],
        );
      });

      await expect(
        service.crearSerie({
          coacheeId: 'coachee-1',
          fechaHora: '2026-08-03T15:00:00.000Z',
          cantidadSesiones: 3,
        }),
      ).rejects.toThrow(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('update — aplicarASerie', () => {
    it('shifts future serie-mates by the same delta when aplicarASerie is set', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        recurrenciaId: 'rec-1',
        fechaHora: new Date('2026-08-03T15:00:00.000Z'),
      });
      const futura = {
        id: 's2',
        recurrenciaId: 'rec-1',
        fechaHora: new Date('2026-08-10T15:00:00.000Z'),
      };
      repo.find.mockResolvedValue([futura]);

      await service.update('s1', {
        fechaHora: '2026-08-03T16:00:00.000Z', // +1h
        aplicarASerie: true,
      });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 's2',
          fechaHora: new Date('2026-08-10T16:00:00.000Z'),
        }),
      );
    });

    it('does not touch other sessions when aplicarASerie is not set', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        recurrenciaId: 'rec-1',
        fechaHora: new Date('2026-08-03T15:00:00.000Z'),
      });

      await service.update('s1', { fechaHora: '2026-08-03T16:00:00.000Z' });

      expect(repo.save).toHaveBeenCalledTimes(1);
    });

    it('does nothing extra when the session has no recurrenciaId', async () => {
      repo.findOne.mockResolvedValue({
        id: 's1',
        recurrenciaId: null,
        fechaHora: new Date('2026-08-03T15:00:00.000Z'),
      });

      await service.update('s1', {
        fechaHora: '2026-08-03T16:00:00.000Z',
        aplicarASerie: true,
      });

      expect(repo.save).toHaveBeenCalledTimes(1);
    });
  });
});
