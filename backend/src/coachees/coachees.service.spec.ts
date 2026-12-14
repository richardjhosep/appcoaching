import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { CoacheesService } from './coachees.service';
import { Coachee } from './entities/coachee.entity';
import { VERSION_CONSENTIMIENTO_SENSIBLES } from './consentimiento-sensibles';
import { SolicitudConsentimiento } from './entities/solicitud-consentimiento.entity';
import { EstadoSolicitudConsentimiento } from './enums/estado-solicitud-consentimiento.enum';
import { EmpresasService } from '../empresas/empresas.service';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import { ConfigService } from '@nestjs/config';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

type PartialCoachee = Partial<Coachee>;
type PartialSolicitud = Partial<SolicitudConsentimiento>;

describe('CoacheesService', () => {
  let service: CoacheesService;
  let repo: {
    findOne: jest.Mock<Promise<PartialCoachee | null>, unknown[]>;
    find: jest.Mock<Promise<PartialCoachee[]>, unknown[]>;
    create: jest.Mock<PartialCoachee, [PartialCoachee]>;
    save: jest.Mock<Promise<PartialCoachee>, [PartialCoachee]>;
    manager: { query: jest.Mock };
  };
  let solicitudesRepo: {
    findOne: jest.Mock<Promise<PartialSolicitud | null>, unknown[]>;
    create: jest.Mock<PartialSolicitud, [PartialSolicitud]>;
    save: jest.Mock<Promise<PartialSolicitud>, [PartialSolicitud]>;
  };
  let empresas: {
    exists: jest.Mock<Promise<boolean>, [string]>;
    getCompetencias: jest.Mock;
  };
  let users: {
    createUser: jest.Mock;
    resetPassword: jest.Mock;
    setActivo: jest.Mock;
    removeById: jest.Mock;
  };
  let email: { sendSolicitudConsentimiento: jest.Mock };
  let config: { get: jest.Mock };

  const buildActor = (
    role: Role,
    empresaId: string | null = null,
  ): AuthenticatedUser => ({
    id: 'actor-1',
    email: 'actor@example.com',
    role,
    empresaId,
  });

  beforeEach(() => {
    repo = {
      findOne: jest.fn<Promise<PartialCoachee | null>, unknown[]>(),
      find: jest.fn<Promise<PartialCoachee[]>, unknown[]>(),
      create: jest.fn((data: PartialCoachee) => data),
      save: jest.fn((data: PartialCoachee) =>
        Promise.resolve({ id: 'generated-id', ...data }),
      ),
      manager: { query: jest.fn().mockResolvedValue([{ total: 0 }]) },
    };
    solicitudesRepo = {
      findOne: jest.fn<Promise<PartialSolicitud | null>, unknown[]>(),
      create: jest.fn((data: PartialSolicitud) => data),
      save: jest.fn((data: PartialSolicitud) =>
        Promise.resolve({ id: 'solicitud-generated-id', ...data }),
      ),
    };
    empresas = {
      exists: jest.fn<Promise<boolean>, [string]>(),
      getCompetencias: jest.fn(),
    };
    users = {
      createUser: jest.fn().mockResolvedValue({
        user: { id: 'user-1' },
        temporaryPassword: 'temp-pass',
      }),
      resetPassword: jest.fn().mockResolvedValue('nueva-temp'),
      setActivo: jest.fn(),
      removeById: jest.fn().mockResolvedValue(undefined),
    };
    email = {
      sendSolicitudConsentimiento: jest.fn().mockResolvedValue(undefined),
    };
    config = { get: jest.fn().mockReturnValue('http://localhost:5183') };
    service = new CoacheesService(
      repo as unknown as Repository<Coachee>,
      solicitudesRepo as unknown as Repository<SolicitudConsentimiento>,
      empresas as unknown as EmpresasService,
      users as unknown as UsersService,
      email as unknown as EmailService,
      config as unknown as ConfigService,
    );
  });

  describe('create', () => {
    it('creates an independent coachee (no empresa) with a login account', async () => {
      const { coachee, temporaryPassword } = await service.create({
        nombre: 'Ignacio Prieto',
        email: 'ignacio@example.com',
      });

      expect(users.createUser).toHaveBeenCalledWith(
        'ignacio@example.com',
        Role.COACHEE,
        { nombre: 'Ignacio Prieto', enviarCorreo: true },
      );
      expect(coachee.userId).toBe('user-1');
      expect(coachee.invitacionEnviadaEn).toBeInstanceOf(Date);
      expect(coachee.empresaId).toBeNull();
      expect(temporaryPassword).toBe('temp-pass');
    });

    it('creates the account without emailing when enviarInvitacion is false', async () => {
      users.createUser.mockResolvedValue({
        user: { id: 'user-1' },
        temporaryPassword: null,
      });

      const { coachee, temporaryPassword } = await service.create({
        nombre: 'Sin Aviso',
        email: 'sin-aviso@example.com',
        enviarInvitacion: false,
      });

      expect(users.createUser).toHaveBeenCalledWith(
        'sin-aviso@example.com',
        Role.COACHEE,
        { nombre: 'Sin Aviso', enviarCorreo: false },
      );
      expect(coachee.invitacionEnviadaEn).toBeNull();
      expect(temporaryPassword).toBeNull();
    });

    it('creates a coachee linked to an existing empresa', async () => {
      empresas.exists.mockResolvedValue(true);

      const { coachee } = await service.create({
        nombre: 'María Fernanda Soto',
        email: 'maria@example.com',
        empresaId: 'empresa-1',
      });

      expect(coachee.empresaId).toBe('empresa-1');
    });

    it('rejects when empresaId does not exist', async () => {
      empresas.exists.mockResolvedValue(false);

      await expect(
        service.create({
          nombre: 'X',
          email: 'x@example.com',
          empresaId: 'missing',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(users.createUser).not.toHaveBeenCalled();
    });
  });

  describe('findAllForActor', () => {
    it('returns every coachee for a Coach', async () => {
      repo.find.mockResolvedValue([]);

      await service.findAllForActor(buildActor(Role.COACH));

      expect(repo.find).toHaveBeenCalledWith({
        relations: { empresa: true, user: true },
      });
    });

    it('scopes to the empresa for an Empresa actor', async () => {
      repo.find.mockResolvedValue([]);

      await service.findAllForActor(buildActor(Role.EMPRESA, 'empresa-1'));

      expect(repo.find).toHaveBeenCalledWith({
        where: { empresaId: 'empresa-1' },
        relations: { empresa: true, user: true },
      });
    });

    it('returns an empty list for an Empresa actor without empresaId', async () => {
      const result = await service.findAllForActor(
        buildActor(Role.EMPRESA, null),
      );

      expect(result).toEqual([]);
      expect(repo.find).not.toHaveBeenCalled();
    });
  });

  describe('getMisCompetenciasEmpresa', () => {
    it("returns the competencias of the coachee's empresa", async () => {
      repo.findOne.mockResolvedValue({
        id: 'coachee-1',
        empresaId: 'empresa-1',
      });
      empresas.getCompetencias.mockResolvedValue([
        { id: 'ec-1', empresaId: 'empresa-1', competenciaId: 'comp-1' },
      ]);

      const result = await service.getMisCompetenciasEmpresa('user-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        relations: { empresa: true, user: true },
      });
      expect(empresas.getCompetencias).toHaveBeenCalledWith('empresa-1');
      expect(result).toEqual([
        { id: 'ec-1', empresaId: 'empresa-1', competenciaId: 'comp-1' },
      ]);
    });

    it('returns [] for an independent coachee, without calling empresas', async () => {
      repo.findOne.mockResolvedValue({ id: 'coachee-1', empresaId: null });

      const result = await service.getMisCompetenciasEmpresa('user-1');

      expect(result).toEqual([]);
      expect(empresas.getCompetencias).not.toHaveBeenCalled();
    });

    it('returns [] when the coachee profile does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      const result = await service.getMisCompetenciasEmpresa('user-1');

      expect(result).toEqual([]);
      expect(empresas.getCompetencias).not.toHaveBeenCalled();
    });
  });

  describe('findOneForActor', () => {
    it('throws NotFoundException when the coachee does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.findOneForActor('missing', buildActor(Role.COACH)),
      ).rejects.toThrow(NotFoundException);
    });

    it('allows an Empresa actor to view a coachee from their own empresa', async () => {
      repo.findOne.mockResolvedValue({ id: 'c1', empresaId: 'empresa-1' });

      const coachee = await service.findOneForActor(
        'c1',
        buildActor(Role.EMPRESA, 'empresa-1'),
      );

      expect(coachee.id).toBe('c1');
    });

    it('rejects an Empresa actor viewing a coachee from another empresa', async () => {
      repo.findOne.mockResolvedValue({ id: 'c1', empresaId: 'empresa-2' });

      await expect(
        service.findOneForActor('c1', buildActor(Role.EMPRESA, 'empresa-1')),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('actualizarMiPerfil', () => {
    it('updates the contact and presentation fields for the coachee owning that userId', async () => {
      repo.findOne.mockResolvedValue({ id: 'c1', userId: 'user-1' });

      const updated = await service.actualizarMiPerfil('user-1', {
        telefono: '+56911112222',
        emailContacto: 'personal@example.com',
        bio: 'Me gusta correr y leer.',
        compartirPerfilConCoach: true,
      });

      expect(updated.telefono).toBe('+56911112222');
      expect(updated.emailContacto).toBe('personal@example.com');
      expect(updated.bio).toBe('Me gusta correr y leer.');
      expect(updated.compartirPerfilConCoach).toBe(true);
    });

    it('throws NotFoundException when no coachee profile exists for that user', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.actualizarMiPerfil('user-x', {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('actualizarMiFoto', () => {
    it('replaces the previous foto and saves the new file info', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        userId: 'user-1',
        fotoPath: null,
      });

      const archivo = {
        filename: 'foto-coachee-abc.jpg',
        originalname: 'yo.jpg',
      } as Express.Multer.File;
      const updated = await service.actualizarMiFoto('user-1', archivo);

      expect(updated.fotoPath).toBe('foto-coachee-abc.jpg');
      expect(updated.fotoNombre).toBe('yo.jpg');
    });

    it('throws NotFoundException when no coachee profile exists for that user', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.actualizarMiFoto('user-x', {} as Express.Multer.File),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('setConsentimiento', () => {
    it('sets consentimientoFecha when marking as informado', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        consentimientoInformado: false,
      });

      const updated = await service.setConsentimiento('c1', true);

      expect(updated.consentimientoInformado).toBe(true);
      expect(updated.consentimientoFecha).toBeInstanceOf(Date);
    });

    it('clears consentimientoFecha when unmarking', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        consentimientoInformado: true,
        consentimientoFecha: new Date('2026-01-01'),
      });

      const updated = await service.setConsentimiento('c1', false);

      expect(updated.consentimientoInformado).toBe(false);
      expect(updated.consentimientoFecha).toBeNull();
    });

    it('throws NotFoundException when the coachee does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.setConsentimiento('missing', true)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('setActivo', () => {
    it('deactivates the coachee and its linked user account', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        userId: 'user-1',
        activo: true,
      });

      const updated = await service.setActivo('c1', false);

      expect(updated.activo).toBe(false);
      expect(users.setActivo).toHaveBeenCalledWith('user-1', false);
    });

    it('throws NotFoundException when the coachee does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.setActivo('missing', false)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('deletes the linked user (cascading to the coachee) when there is no history', async () => {
      repo.findOne.mockResolvedValue({ id: 'c1', userId: 'user-1' });
      repo.manager.query.mockResolvedValue([{ total: 0 }]);

      await service.remove('c1');

      expect(users.removeById).toHaveBeenCalledWith('user-1');
    });

    it('rejects when the coachee already has coaching history', async () => {
      repo.findOne.mockResolvedValue({ id: 'c1', userId: 'user-1' });
      repo.manager.query.mockResolvedValue([{ total: 3 }]);

      await expect(service.remove('c1')).rejects.toThrow(ConflictException);
      expect(users.removeById).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the coachee does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('enviarInvitacion', () => {
    it('generates a fresh temporary password, emails it and records the date', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        nombre: 'Rodrigo Peña',
        invitacionEnviadaEn: null,
        user: { id: 'u1', mustChangePassword: true },
      } as unknown as PartialCoachee);

      const coachee = await service.enviarInvitacion('c1');

      expect(users.resetPassword).toHaveBeenCalledWith('u1', {
        nombre: 'Rodrigo Peña',
        incluirGuia: true,
      });
      expect(coachee.invitacionEnviadaEn).toBeInstanceOf(Date);
    });

    it('refuses once the coachee has already logged in and chosen a password', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        nombre: 'Rodrigo Peña',
        user: { id: 'u1', mustChangePassword: false },
      } as unknown as PartialCoachee);

      await expect(service.enviarInvitacion('c1')).rejects.toThrow(
        BadRequestException,
      );
      expect(users.resetPassword).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the coachee does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.enviarInvitacion('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('solicitarConsentimiento', () => {
    it('creates a solicitud with a random token and emails the coachee', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        nombre: 'Rodrigo Peña',
        emailContacto: null,
        user: { email: 'rodrigo@test.com' },
      } as unknown as PartialCoachee);

      await service.solicitarConsentimiento('c1');

      expect(solicitudesRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ coacheeId: 'c1' }),
      );
      const [creado] = solicitudesRepo.create.mock.calls[0];
      expect(typeof creado.token).toBe('string');
      expect(creado.token!.length).toBeGreaterThan(20);
      expect(creado.expiraEn).toBeInstanceOf(Date);

      expect(email.sendSolicitudConsentimiento).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'rodrigo@test.com',
          nombreCoachee: 'Rodrigo Peña',
        }),
      );
    });

    it('prefers emailContacto over the login email when both exist', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        nombre: 'Rodrigo Peña',
        emailContacto: 'rodrigo.personal@test.com',
        user: { email: 'rodrigo@test.com' },
      } as unknown as PartialCoachee);

      await service.solicitarConsentimiento('c1');

      expect(email.sendSolicitudConsentimiento).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'rodrigo.personal@test.com' }),
      );
    });

    it('throws NotFoundException when the coachee does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.solicitarConsentimiento('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('consentimiento de datos sensibles', () => {
    it('lo otorga con fecha y versión del texto', async () => {
      repo.findOne.mockResolvedValue({ id: 'c1', userId: 'user-1' });

      const coachee = await service.aceptarMisDatosSensibles('user-1');

      expect(coachee.consentimientoSensibles).toBe(true);
      expect(coachee.consentimientoSensiblesFecha).toBeInstanceOf(Date);
      expect(coachee.consentimientoSensiblesVersion).toBe(
        VERSION_CONSENTIMIENTO_SENSIBLES,
      );
    });

    it('al revocarlo borra fecha y versión', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        userId: 'user-1',
        consentimientoSensibles: true,
        consentimientoSensiblesFecha: new Date(),
        consentimientoSensiblesVersion: VERSION_CONSENTIMIENTO_SENSIBLES,
      });

      const coachee = await service.revocarMisDatosSensibles('user-1');

      expect(coachee.consentimientoSensibles).toBe(false);
      expect(coachee.consentimientoSensiblesFecha).toBeNull();
      expect(coachee.consentimientoSensiblesVersion).toBeNull();
    });

    it('exigirConsentimientoSensibles deja pasar solo con consentimiento de la versión vigente', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        consentimientoSensibles: true,
        consentimientoSensiblesVersion: VERSION_CONSENTIMIENTO_SENSIBLES,
      });
      await expect(
        service.exigirConsentimientoSensibles('user-1'),
      ).resolves.toBeUndefined();

      repo.findOne.mockResolvedValue({
        id: 'c1',
        consentimientoSensibles: false,
        consentimientoSensiblesVersion: null,
      });
      await expect(
        service.exigirConsentimientoSensibles('user-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      repo.findOne.mockResolvedValue({
        id: 'c1',
        consentimientoSensibles: true,
        consentimientoSensiblesVersion: '2020-01',
      });
      await expect(
        service.exigirConsentimientoSensibles('user-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('aceptarMiConsentimiento', () => {
    it('marks the coachee as consentido and records an ACEPTADO solicitud as evidence', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        userId: 'user-1',
        consentimientoInformado: false,
        consentimientoFecha: null,
      });

      const coachee = await service.aceptarMiConsentimiento('user-1');

      expect(coachee.consentimientoInformado).toBe(true);
      expect(coachee.consentimientoFecha).toBeInstanceOf(Date);
      expect(solicitudesRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          coacheeId: 'c1',
          estado: EstadoSolicitudConsentimiento.ACEPTADO,
        }),
      );
      expect(solicitudesRepo.save).toHaveBeenCalled();
    });

    it('is idempotent when the coachee already consented', async () => {
      repo.findOne.mockResolvedValue({
        id: 'c1',
        userId: 'user-1',
        consentimientoInformado: true,
        consentimientoFecha: new Date('2026-01-01'),
      });

      const coachee = await service.aceptarMiConsentimiento('user-1');

      expect(coachee.consentimientoInformado).toBe(true);
      expect(solicitudesRepo.save).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('throws NotFound when the user has no coachee profile', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.aceptarMiConsentimiento('user-x')).rejects.toThrow(
        'Perfil de coachee no encontrado.',
      );
    });
  });

  describe('responderSolicitud', () => {
    // Fábrica (no un objeto compartido): responderSolicitud() muta la solicitud y el
    // coachee en el lugar, así que reusar la misma instancia entre tests haría que un
    // test contaminara el estado inicial del siguiente.
    function solicitudPendiente(
      overrides: Record<string, unknown> = {},
    ): PartialSolicitud {
      return {
        id: 's1',
        coacheeId: 'c1',
        token: 'tok-123',
        estado: EstadoSolicitudConsentimiento.PENDIENTE,
        expiraEn: new Date(Date.now() + 60_000),
        respondidoEn: null,
        coachee: {
          id: 'c1',
          userId: 'user-1',
          consentimientoInformado: false,
          consentimientoFecha: null,
        },
        ...overrides,
      } as unknown as PartialSolicitud;
    }

    it('accepting marks the coachee as consentido and the solicitud as aceptado', async () => {
      solicitudesRepo.findOne.mockResolvedValue(solicitudPendiente());

      const coachee = await service.responderSolicitud('tok-123', true);

      expect(coachee.consentimientoInformado).toBe(true);
      expect(coachee.consentimientoFecha).toBeInstanceOf(Date);
      expect(solicitudesRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: EstadoSolicitudConsentimiento.ACEPTADO,
        }),
      );
    });

    it('rejecting marks the coachee as no consentido', async () => {
      solicitudesRepo.findOne.mockResolvedValue(solicitudPendiente());

      const coachee = await service.responderSolicitud('tok-123', false);

      expect(coachee.consentimientoInformado).toBe(false);
      expect(coachee.consentimientoFecha).toBeNull();
    });

    it('rejects responding twice to the same solicitud', async () => {
      solicitudesRepo.findOne.mockResolvedValue(
        solicitudPendiente({ estado: EstadoSolicitudConsentimiento.ACEPTADO }),
      );

      await expect(service.responderSolicitud('tok-123', true)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects responding to an expired solicitud', async () => {
      solicitudesRepo.findOne.mockResolvedValue(
        solicitudPendiente({ expiraEn: new Date(Date.now() - 60_000) }),
      );

      await expect(service.responderSolicitud('tok-123', true)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws NotFoundException for an unknown token', async () => {
      solicitudesRepo.findOne.mockResolvedValue(null);

      await expect(service.responderSolicitud('gone', true)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
