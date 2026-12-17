import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { AvisosSemanalesService } from './avisos-semanales.service';
import { CompromisoCoachee } from './entities/compromiso-coachee.entity';
import { Sesion } from './entities/sesion.entity';
import { Coachee } from '../coachees/entities/coachee.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { EmailService } from '../email/email.service';
import { ConfiguracionService } from '../configuracion/configuracion.service';

// Miércoles 16-dic-2026 13:00 UTC = 10:00 en Chile (ya pasó el lunes 08:00 de esa semana).
const ahora = new Date('2026-12-16T13:00:00Z');
const hace10Dias = new Date('2026-12-06T12:00:00Z');

const coachee = (extra: Partial<Coachee> = {}) =>
  ({
    id: 'c1',
    userId: 'u1',
    nombre: 'Ana',
    activo: true,
    user: { email: 'ana@x.cl' },
    ultimoAvisoCompromisosEn: null,
    ultimoResumenSemanalEn: null,
    ...extra,
  }) as unknown as Coachee;

describe('AvisosSemanalesService', () => {
  let compromisos: { find: jest.Mock };
  let sesiones: { findOne: jest.Mock; count: jest.Mock };
  let coachees: { find: jest.Mock; update: jest.Mock };
  let notificaciones: { crear: jest.Mock };
  let email: {
    sendRecordatorioCompromisos: jest.Mock;
    sendResumenSemanal: jest.Mock;
  };
  let configuracion: { avisoActivo: jest.Mock };
  let service: AvisosSemanalesService;

  beforeEach(() => {
    compromisos = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'k1',
          coacheeId: 'c1',
          texto: 'Hablar con Eduardo',
          createdAt: hace10Dias,
          coachee: coachee(),
        },
      ]),
    };
    sesiones = {
      findOne: jest
        .fn()
        .mockResolvedValue({ fechaHora: new Date('2026-12-18T13:00:00Z') }),
      count: jest.fn().mockResolvedValue(3),
    };
    coachees = {
      find: jest.fn().mockResolvedValue([coachee()]),
      update: jest.fn().mockResolvedValue(undefined),
    };
    notificaciones = { crear: jest.fn().mockResolvedValue({}) };
    email = {
      sendRecordatorioCompromisos: jest.fn().mockResolvedValue(undefined),
      sendResumenSemanal: jest.fn().mockResolvedValue(undefined),
    };
    configuracion = { avisoActivo: jest.fn().mockResolvedValue(true) };
    service = new AvisosSemanalesService(
      compromisos as unknown as Repository<CompromisoCoachee>,
      sesiones as unknown as Repository<Sesion>,
      coachees as unknown as Repository<Coachee>,
      notificaciones as unknown as NotificacionesService,
      email as unknown as EmailService,
      { get: () => 'https://app.test' } as unknown as ConfigService,
      configuracion as unknown as ConfiguracionService,
    );
  });

  it('con los dos interruptores apagados no consulta ni envía nada', async () => {
    configuracion.avisoActivo.mockResolvedValue(false);
    await expect(service.ejecutar(ahora)).resolves.toEqual({
      compromisos: 0,
      resumenes: 0,
    });
    expect(compromisos.find).not.toHaveBeenCalled();
    expect(coachees.find).not.toHaveBeenCalled();
    expect(email.sendResumenSemanal).not.toHaveBeenCalled();
  });

  it('cada interruptor es independiente', async () => {
    configuracion.avisoActivo.mockImplementation((clave: string) =>
      Promise.resolve(clave === 'resumen_semanal'),
    );
    const r = await service.ejecutar(ahora);
    expect(r).toEqual({ compromisos: 0, resumenes: 1 });
    expect(email.sendRecordatorioCompromisos).not.toHaveBeenCalled();
  });

  describe('recordatorio de compromisos', () => {
    beforeEach(() => {
      configuracion.avisoActivo.mockImplementation((c: string) =>
        Promise.resolve(c === 'recordatorio_compromisos'),
      );
    });

    it('pregunta por los compromisos abiertos, por campana y correo, y marca al coachee', async () => {
      await expect(service.ejecutar(ahora)).resolves.toEqual({
        compromisos: 1,
        resumenes: 0,
      });
      expect(notificaciones.crear).toHaveBeenCalledWith(
        'u1',
        'compromisos_pendientes',
        expect.any(String),
        '/coachee/mi-aprendizaje',
      );
      expect(coachees.update).toHaveBeenCalledWith('c1', {
        ultimoAvisoCompromisosEn: ahora,
      });
      expect(email.sendRecordatorioCompromisos).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'ana@x.cl',
          compromisos: ['Hablar con Eduardo'],
        }),
      );
    });

    it('agrupa: un solo aviso por coachee aunque tenga varios compromisos', async () => {
      const c = coachee();
      compromisos.find.mockResolvedValue([
        {
          id: 'k1',
          coacheeId: 'c1',
          texto: 'Uno',
          createdAt: hace10Dias,
          coachee: c,
        },
        {
          id: 'k2',
          coacheeId: 'c1',
          texto: 'Dos',
          createdAt: hace10Dias,
          coachee: c,
        },
      ]);
      await expect(service.ejecutar(ahora)).resolves.toMatchObject({
        compromisos: 1,
      });
      expect(email.sendRecordatorioCompromisos).toHaveBeenCalledWith(
        expect.objectContaining({ compromisos: ['Uno', 'Dos'] }),
      );
    });

    it('no repite si ya se avisó en los últimos 7 días', async () => {
      compromisos.find.mockResolvedValue([
        {
          id: 'k1',
          coacheeId: 'c1',
          texto: 'Uno',
          createdAt: hace10Dias,
          coachee: coachee({
            ultimoAvisoCompromisosEn: new Date('2026-12-14T12:00:00Z'),
          }),
        },
      ]);
      await expect(service.ejecutar(ahora)).resolves.toMatchObject({
        compromisos: 0,
      });
      expect(notificaciones.crear).not.toHaveBeenCalled();
    });

    it('ignora a coachees inactivos', async () => {
      compromisos.find.mockResolvedValue([
        {
          id: 'k1',
          coacheeId: 'c1',
          texto: 'Uno',
          createdAt: hace10Dias,
          coachee: coachee({ activo: false }),
        },
      ]);
      await expect(service.ejecutar(ahora)).resolves.toMatchObject({
        compromisos: 0,
      });
    });
  });

  describe('resumen semanal', () => {
    beforeEach(() => {
      configuracion.avisoActivo.mockImplementation((c: string) =>
        Promise.resolve(c === 'resumen_semanal'),
      );
      compromisos.find.mockResolvedValue([{ texto: 'Delegar el informe' }]);
    });

    it('envía el resumen con la próxima sesión y los compromisos abiertos, y marca la semana', async () => {
      await expect(service.ejecutar(ahora)).resolves.toEqual({
        compromisos: 0,
        resumenes: 1,
      });
      expect(coachees.update).toHaveBeenCalledWith('c1', {
        ultimoResumenSemanalEn: ahora,
      });
      expect(email.sendResumenSemanal.mock.calls[0]).toBeDefined();
      expect(email.sendResumenSemanal).toHaveBeenCalledWith(
        expect.objectContaining({
          compromisosAbiertos: ['Delegar el informe'],
        }),
      );
    });

    it('no envía antes del lunes 08:00 de Chile', async () => {
      // Lunes 14-dic 10:00 UTC = 07:00 en Chile.
      await expect(
        service.ejecutar(new Date('2026-12-14T10:00:00Z')),
      ).resolves.toMatchObject({ resumenes: 0 });
    });

    it('no repite en la misma semana', async () => {
      coachees.find.mockResolvedValue([
        coachee({ ultimoResumenSemanalEn: new Date('2026-12-14T12:00:00Z') }),
      ]);
      await expect(service.ejecutar(ahora)).resolves.toMatchObject({
        resumenes: 0,
      });
    });

    it('no escribe a quien todavía no tiene ninguna sesión', async () => {
      sesiones.count.mockResolvedValue(0);
      await expect(service.ejecutar(ahora)).resolves.toMatchObject({
        resumenes: 0,
      });
      expect(coachees.update).not.toHaveBeenCalled();
    });

    it('un fallo con un coachee no impide el siguiente ni lanza', async () => {
      coachees.find.mockResolvedValue([
        coachee({ id: 'x', user: { email: 'x@x.cl' } as never }),
        coachee(),
      ]);
      sesiones.findOne
        .mockRejectedValueOnce(new Error('bd'))
        .mockResolvedValue(null);
      await expect(service.ejecutar(ahora)).resolves.toMatchObject({
        resumenes: 1,
      });
    });
  });
});
