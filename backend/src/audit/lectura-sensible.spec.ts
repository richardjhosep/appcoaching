import { AutoconocimientoController } from '../autoconocimiento/autoconocimiento.controller';
import { SeguimientoController } from '../seguimiento/seguimiento.controller';
import { TestEstiloController } from '../test-estilo/test-estilo.controller';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { AuditService } from './audit.service';
import type { AutoconocimientoService } from '../autoconocimiento/autoconocimiento.service';
import type { SeguimientoService } from '../seguimiento/seguimiento.service';
import type { CoacheesService } from '../coachees/coachees.service';
import type { TestEstiloService } from '../test-estilo/test-estilo.service';

// Ley 21.719: cada lectura de datos sensibles por alguien distinto del titular queda auditada.
describe('auditoría de lecturas de datos sensibles', () => {
  const coach: AuthenticatedUser = {
    id: 'coach-1',
    email: 'coach@test.com',
    role: Role.COACH,
    empresaId: null,
  };
  const coachee: AuthenticatedUser = {
    id: 'user-coachee',
    email: 'coachee@test.com',
    role: Role.COACHEE,
    empresaId: null,
  };
  const verComo: AuthenticatedUser = { ...coachee, impersonadoPor: 'admin-1' };

  let record: jest.Mock;
  let audit: AuditService;

  beforeEach(() => {
    record = jest.fn().mockResolvedValue(undefined);
    audit = { record } as unknown as AuditService;
  });

  describe('autoconocimiento del coachee (coach)', () => {
    function controller(secciones: unknown[]) {
      const service = {
        findCompartidasDeCoachee: jest.fn().mockResolvedValue(secciones),
      } as unknown as AutoconocimientoService;
      return new AutoconocimientoController(service, audit);
    }

    it('registra la consulta cuando hay secciones compartidas', async () => {
      await controller([{ seccion: 'red_apoyo' }]).findCompartidas(
        'coachee-1',
        coach,
      );
      expect(record).toHaveBeenCalledWith('DATOS_SENSIBLES_CONSULTADOS', {
        userId: 'coach-1',
        targetType: 'Coachee',
        targetId: 'coachee-1',
        metadata: { dato: 'autoconocimiento', via: 'coach' },
      });
    });

    it('no registra nada si no hay secciones compartidas', async () => {
      await controller([]).findCompartidas('coachee-1', coach);
      expect(record).not.toHaveBeenCalled();
    });
  });

  describe('diario (coachee)', () => {
    function controller(entradas: unknown[]) {
      const service = {
        listEntradasDiarioOwn: jest.fn().mockResolvedValue(entradas),
      } as unknown as SeguimientoService;
      return new SeguimientoController(
        service,
        {} as unknown as CoacheesService,
        audit,
      );
    }

    it('el titular lee su diario sin registro', async () => {
      await controller([{ id: 'e1' }]).listMyDiario(coachee);
      expect(record).not.toHaveBeenCalled();
    });

    it('en "Ver como" registra al superadmin como lector', async () => {
      await controller([{ id: 'e1' }]).listMyDiario(verComo);
      expect(record).toHaveBeenCalledWith('DATOS_SENSIBLES_CONSULTADOS', {
        userId: 'admin-1',
        targetType: 'User',
        targetId: 'user-coachee',
        metadata: { dato: 'diario', via: 'ver_como' },
      });
    });
  });

  describe('tests de estilo', () => {
    function controller(intentos: unknown[]) {
      const service = {
        misIntentos: jest.fn().mockResolvedValue(intentos),
        intentosDeTest: jest.fn().mockResolvedValue(intentos),
      } as unknown as TestEstiloService;
      return new TestEstiloController(service, audit);
    }

    it('el coach consulta resultados: registra cuántos coachees aparecen', async () => {
      await controller([
        { coacheeId: 'a' },
        { coacheeId: 'a' },
        { coacheeId: 'b' },
      ]).intentosDeTest('test-1', coach);
      expect(record).toHaveBeenCalledWith('DATOS_SENSIBLES_CONSULTADOS', {
        userId: 'coach-1',
        targetType: 'TestEstilo',
        targetId: 'test-1',
        metadata: { dato: 'tests_estilo', via: 'coach', coachees: 2 },
      });
    });

    it('sin intentos no registra', async () => {
      await controller([]).intentosDeTest('test-1', coach);
      expect(record).not.toHaveBeenCalled();
    });

    it('los propios resultados del coachee solo se registran en "Ver como"', async () => {
      await controller([{ coacheeId: 'a' }]).misIntentos(coachee);
      expect(record).not.toHaveBeenCalled();
      await controller([{ coacheeId: 'a' }]).misIntentos(verComo);
      expect(record).toHaveBeenCalledWith(
        'DATOS_SENSIBLES_CONSULTADOS',
        expect.objectContaining({
          userId: 'admin-1',
          metadata: { dato: 'tests_estilo', via: 'ver_como' },
        }),
      );
    });
  });
});
