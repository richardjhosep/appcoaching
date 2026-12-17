import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import {
  cuandoEsSesion,
  RecordatoriosSesionService,
} from './recordatorios-sesion.service';
import { Sesion } from './entities/sesion.entity';
import { Coachee } from '../coachees/entities/coachee.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { EmailService } from '../email/email.service';
import { ConfiguracionService } from '../configuracion/configuracion.service';

describe('cuandoEsSesion', () => {
  // 15-dic-2026 es verano en Chile: UTC-3.
  const ahora = new Date('2026-12-15T12:00:00Z'); // 09:00 en Chile
  it('dice "hoy" para el mismo día de Chile', () => {
    expect(cuandoEsSesion(new Date('2026-12-15T20:00:00Z'), ahora)).toBe(
      'hoy a las 17:00',
    );
  });
  it('dice "mañana" para el día siguiente en Chile', () => {
    expect(cuandoEsSesion(new Date('2026-12-16T11:00:00Z'), ahora)).toBe(
      'mañana a las 08:00',
    );
  });
});

describe('RecordatoriosSesionService', () => {
  const ahora = new Date('2026-12-15T12:00:00Z');
  let sesiones: { find: jest.Mock; update: jest.Mock };
  let coachees: { findOne: jest.Mock };
  let notificaciones: { crear: jest.Mock };
  let email: { sendRecordatorioSesionProxima: jest.Mock };
  let configuracion: { avisoActivo: jest.Mock };
  let service: RecordatoriosSesionService;

  beforeEach(() => {
    sesiones = {
      find: jest.fn().mockResolvedValue([
        {
          id: 's1',
          coacheeId: 'c1',
          fechaHora: new Date('2026-12-16T11:00:00Z'),
        },
      ]),
      update: jest.fn().mockResolvedValue(undefined),
    };
    coachees = {
      findOne: jest.fn().mockResolvedValue({
        id: 'c1',
        userId: 'u1',
        nombre: 'Ana',
        user: { email: 'ana@x.cl' },
      }),
    };
    notificaciones = { crear: jest.fn().mockResolvedValue({}) };
    email = {
      sendRecordatorioSesionProxima: jest.fn().mockResolvedValue(undefined),
    };
    configuracion = { avisoActivo: jest.fn().mockResolvedValue(true) };
    service = new RecordatoriosSesionService(
      sesiones as unknown as Repository<Sesion>,
      coachees as unknown as Repository<Coachee>,
      notificaciones as unknown as NotificacionesService,
      email as unknown as EmailService,
      { get: () => 'https://app.test' } as unknown as ConfigService,
      configuracion as unknown as ConfiguracionService,
    );
  });

  it('avisa por campana y correo, y marca la sesión para no repetir', async () => {
    await expect(service.ejecutar(ahora)).resolves.toBe(1);

    expect(notificaciones.crear).toHaveBeenCalledWith(
      'u1',
      'sesion_proxima',
      'Tu próxima sesión es mañana a las 08:00.',
      '/coachee/sesiones',
    );
    expect(sesiones.update).toHaveBeenCalledWith('s1', {
      recordatorioEnviadoEn: ahora,
    });
    expect(email.sendRecordatorioSesionProxima).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ana@x.cl',
        verUrl: 'https://app.test/coachee/sesiones',
      }),
    );
  });

  it('no repite el aviso si la campana ya se creó pero el correo falla', async () => {
    email.sendRecordatorioSesionProxima.mockRejectedValue(
      new Error('smtp caído'),
    );
    await expect(service.ejecutar(ahora)).resolves.toBe(1);
    expect(sesiones.update).toHaveBeenCalledTimes(1);
  });

  it('un fallo con una sesión no impide avisar las demás ni lanza', async () => {
    sesiones.find.mockResolvedValue([
      {
        id: 's1',
        coacheeId: 'c1',
        fechaHora: new Date('2026-12-16T11:00:00Z'),
      },
      {
        id: 's2',
        coacheeId: 'c2',
        fechaHora: new Date('2026-12-16T12:00:00Z'),
      },
    ]);
    coachees.findOne
      .mockRejectedValueOnce(new Error('bd'))
      .mockResolvedValueOnce({
        id: 'c2',
        userId: 'u2',
        nombre: 'Luis',
        user: { email: 'l@x.cl' },
      });

    await expect(service.ejecutar(ahora)).resolves.toBe(1);
    expect(notificaciones.crear).toHaveBeenCalledTimes(1);
  });

  it('con el aviso apagado en Configuración no consulta ni envía nada', async () => {
    configuracion.avisoActivo.mockResolvedValue(false);
    await expect(service.ejecutar(ahora)).resolves.toBe(0);
    expect(sesiones.find).not.toHaveBeenCalled();
    expect(notificaciones.crear).not.toHaveBeenCalled();
    expect(email.sendRecordatorioSesionProxima).not.toHaveBeenCalled();
  });

  it('devuelve 0 si la consulta falla', async () => {
    sesiones.find.mockRejectedValue(new Error('bd caída'));
    await expect(service.ejecutar(ahora)).resolves.toBe(0);
  });
});
