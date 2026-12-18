import { NotFoundException } from '@nestjs/common';
import { SeguimientoEquipoService } from './seguimiento-equipo.service';
import type { AuthenticatedUser } from '../auth/auth.types';

describe('SeguimientoEquipoService', () => {
  const actor = { id: 'u1', role: 'empresa', empresaId: 'e1' } as unknown as AuthenticatedUser;
  let coachees: { findAllForActor: jest.Mock };
  let planes: { getByCoacheeId: jest.Mock };
  let ciclos: { findAllForCoachee: jest.Mock };
  let seguimiento: { avanceGeneralForCoachee: jest.Mock };
  let sesiones: { findProximaForCoacheeId: jest.Mock };
  let retro: { listForCoachee: jest.Mock };
  let service: SeguimientoEquipoService;

  beforeEach(() => {
    coachees = { findAllForActor: jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]) };
    planes = { getByCoacheeId: jest.fn().mockResolvedValue({ id: 'plan' }) };
    ciclos = { findAllForCoachee: jest.fn().mockResolvedValue([{ id: 'c' }]) };
    seguimiento = { avanceGeneralForCoachee: jest.fn().mockResolvedValue(40) };
    sesiones = { findProximaForCoacheeId: jest.fn().mockResolvedValue(null) };
    retro = { listForCoachee: jest.fn().mockResolvedValue([{ id: 'r' }]) };
    service = new SeguimientoEquipoService(
      coachees as never,
      planes as never,
      ciclos as never,
      seguimiento as never,
      sesiones as never,
      retro as never,
    );
  });

  it('devuelve una fila por persona del equipo con plan, ciclos, avance y próxima sesión', async () => {
    const filas = await service.deEmpresa(actor);

    expect(filas).toHaveLength(2);
    expect(filas[0]).toEqual({
      coacheeId: 'a',
      plan: { id: 'plan' },
      ciclos: [{ id: 'c' }],
      avance: 40,
      proximaSesion: null,
      retroalimentaciones: [{ id: 'r' }],
      incompleto: false,
    });
  });

  it('un 404 de "sin plan" es null y no marca la fila como incompleta', async () => {
    planes.getByCoacheeId.mockRejectedValue(new NotFoundException());

    const filas = await service.deEmpresa(actor);

    expect(filas[0]!.plan).toBeNull();
    expect(filas[0]!.incompleto).toBe(false);
  });

  it('un fallo real marca solo a esa persona como incompleta y no tumba al resto', async () => {
    ciclos.findAllForCoachee.mockImplementation((id: string) =>
      id === 'a' ? Promise.reject(new Error('boom')) : Promise.resolve([]),
    );

    const filas = await service.deEmpresa(actor);

    expect(filas.find((f) => f.coacheeId === 'a')).toMatchObject({ incompleto: true, ciclos: [] });
    expect(filas.find((f) => f.coacheeId === 'b')).toMatchObject({ incompleto: false });
  });

  it('procesa equipos grandes por lotes sin perder a nadie', async () => {
    coachees.findAllForActor.mockResolvedValue(Array.from({ length: 20 }, (_, i) => ({ id: `p${i}` })));

    const filas = await service.deEmpresa(actor);

    expect(filas).toHaveLength(20);
    expect(planes.getByCoacheeId).toHaveBeenCalledTimes(20);
  });
});
