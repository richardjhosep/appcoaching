import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { Role } from '../auth/enums/role.enum';
import { EmpresasService } from '../empresas/empresas.service';
import { EmailService } from '../email/email.service';
import { SessionRevocationService } from '../redis/session-revocation.service';

type PartialUser = Partial<User>;

describe('UsersService', () => {
  let service: UsersService;
  let repo: {
    findOne: jest.Mock<Promise<PartialUser | null>, unknown[]>;
    find: jest.Mock<Promise<PartialUser[]>, unknown[]>;
    exists: jest.Mock;
    create: jest.Mock<PartialUser, [PartialUser]>;
    save: jest.Mock<Promise<PartialUser>, [PartialUser]>;
    remove: jest.Mock<Promise<PartialUser>, [PartialUser]>;
    delete: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let config: { get: jest.Mock };
  let empresas: { exists: jest.Mock<Promise<boolean>, [string]> };
  let sessions: { revokeAll: jest.Mock };
  let email: { sendTemporaryPassword: jest.Mock };

  beforeEach(() => {
    repo = {
      findOne: jest.fn<Promise<PartialUser | null>, unknown[]>(),
      find: jest.fn<Promise<PartialUser[]>, unknown[]>().mockResolvedValue([]),
      exists: jest.fn(),
      create: jest.fn((data: PartialUser) => data),
      save: jest.fn((data: PartialUser) =>
        Promise.resolve({ id: 'generated-id', ...data }),
      ),
      remove: jest.fn((data: PartialUser) => Promise.resolve(data)),
      delete: jest.fn().mockResolvedValue(undefined),
      createQueryBuilder: jest.fn(),
    };
    config = { get: jest.fn().mockReturnValue(4) };
    empresas = { exists: jest.fn<Promise<boolean>, [string]>() };
    email = { sendTemporaryPassword: jest.fn().mockResolvedValue(undefined) };
    sessions = { revokeAll: jest.fn().mockResolvedValue(undefined) };
    service = new UsersService(
      repo as unknown as Repository<User>,
      config as unknown as ConfigService,
      empresas as unknown as EmpresasService,
      email as unknown as EmailService,
      sessions as unknown as SessionRevocationService,
    );
  });

  describe('createUser', () => {
    it('creates a user with a random temporary password when none is given', async () => {
      repo.findOne.mockResolvedValue(null);

      const { user, temporaryPassword } = await service.createUser(
        'new@example.com',
        Role.COACHEE,
      );

      expect(temporaryPassword).toEqual(expect.any(String));
      expect(temporaryPassword!.length).toBeGreaterThan(0);
      expect(user.mustChangePassword).toBe(true);
      expect(await bcrypt.compare(temporaryPassword!, user.passwordHash)).toBe(
        true,
      );
    });

    it('does not return a temporary password when an explicit one is provided (seed case)', async () => {
      repo.findOne.mockResolvedValue(null);

      const { user, temporaryPassword } = await service.createUser(
        'coach@example.com',
        Role.COACH,
        {
          password: 'chosen-password',
          mustChangePassword: false,
        },
      );

      expect(temporaryPassword).toBeNull();
      expect(user.mustChangePassword).toBe(false);
      expect(await bcrypt.compare('chosen-password', user.passwordHash)).toBe(
        true,
      );
    });

    it('rejects when a user with that email already exists', async () => {
      repo.findOne.mockResolvedValue({ id: 'existing' });

      await expect(
        service.createUser('taken@example.com', Role.COACHEE),
      ).rejects.toThrow(ConflictException);
    });

    it('requires empresaId for the EMPRESA role', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.createUser('empresa@example.com', Role.EMPRESA),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects an empresaId that does not exist', async () => {
      repo.findOne.mockResolvedValue(null);
      empresas.exists.mockResolvedValue(false);

      await expect(
        service.createUser('empresa@example.com', Role.EMPRESA, {
          empresaId: 'missing-empresa-id',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('links the user to the given empresa when role is EMPRESA', async () => {
      repo.findOne.mockResolvedValue(null);
      empresas.exists.mockResolvedValue(true);

      const { user } = await service.createUser(
        'empresa@example.com',
        Role.EMPRESA,
        {
          empresaId: 'empresa-1',
        },
      );

      expect(user.empresaId).toBe('empresa-1');
    });

    it('ignores any empresaId given for non-EMPRESA roles', async () => {
      repo.findOne.mockResolvedValue(null);

      const { user } = await service.createUser(
        'coachee@example.com',
        Role.COACHEE,
        {
          empresaId: 'should-be-ignored',
        },
      );

      expect(user.empresaId).toBeNull();
      expect(empresas.exists).not.toHaveBeenCalled();
    });

    it('sets an expiry and emails the temporary password when none was given', async () => {
      repo.findOne.mockResolvedValue(null);

      const { user, temporaryPassword } = await service.createUser(
        'new@example.com',
        Role.COACHEE,
      );

      expect(user.tempPasswordExpiresAt).toBeInstanceOf(Date);
      expect(user.tempPasswordExpiresAt!.getTime()).toBeGreaterThan(Date.now());
      expect(email.sendTemporaryPassword).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'new@example.com',
          temporaryPassword,
          guideUrl: expect.stringContaining('/guia-coachee') as string,
        }),
      );
    });

    it('does not link the coachee guide for a new coach account', async () => {
      repo.findOne.mockResolvedValue(null);

      await service.createUser('new-coach@example.com', Role.COACH);

      expect(email.sendTemporaryPassword).toHaveBeenCalledWith(
        expect.objectContaining({ guideUrl: undefined }),
      );
    });

    it('creates the account silently when enviarCorreo is false: no email, no password handed out', async () => {
      repo.findOne.mockResolvedValue(null);

      const { user, temporaryPassword } = await service.createUser(
        'later@example.com',
        Role.COACHEE,
        { enviarCorreo: false },
      );

      expect(temporaryPassword).toBeNull();
      expect(user.mustChangePassword).toBe(true);
      expect(user.tempPasswordExpiresAt).toBeNull();
      expect(email.sendTemporaryPassword).not.toHaveBeenCalled();
    });

    it('does not set an expiry or send an email when an explicit password is given', async () => {
      repo.findOne.mockResolvedValue(null);

      const { user } = await service.createUser(
        'coach@example.com',
        Role.COACH,
        {
          password: 'chosen-password',
          mustChangePassword: false,
        },
      );

      expect(user.tempPasswordExpiresAt).toBeNull();
      expect(email.sendTemporaryPassword).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    it('updates the password hash when the current password is correct', async () => {
      const existingHash = await bcrypt.hash('old-password', 4);
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        passwordHash: existingHash,
        mustChangePassword: true,
      });

      await service.changePassword('user-1', 'old-password', 'new-password');

      const saved = repo.save.mock.calls[0][0];
      expect(saved.mustChangePassword).toBe(false);
      expect(saved.tempPasswordExpiresAt).toBeNull();
      expect(await bcrypt.compare('new-password', saved.passwordHash)).toBe(
        true,
      );
    });

    it('closes every open session after changing the password', async () => {
      const existingHash = await bcrypt.hash('old-password', 4);
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        passwordHash: existingHash,
        mustChangePassword: false,
      });

      await service.changePassword('user-1', 'old-password', 'new-password');

      expect(sessions.revokeAll).toHaveBeenCalledWith('user-1');
    });

    it('does not revoke sessions when the current password is wrong', async () => {
      const existingHash = await bcrypt.hash('old-password', 4);
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        passwordHash: existingHash,
      });

      await expect(
        service.changePassword('user-1', 'wrong', 'new-password'),
      ).rejects.toThrow(UnauthorizedException);
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('rejects when the current password is wrong', async () => {
      const existingHash = await bcrypt.hash('old-password', 4);
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        passwordHash: existingHash,
      });

      await expect(
        service.changePassword('user-1', 'wrong', 'new-password'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects when the user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.changePassword('missing', 'a', 'b')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('setNewPassword', () => {
    it('sets the new password without checking a current one', async () => {
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        passwordHash: 'whatever-old-hash',
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(),
      });

      await service.setNewPassword('user-1', 'new-password');

      const saved = repo.save.mock.calls[0][0];
      expect(saved.mustChangePassword).toBe(false);
      expect(saved.tempPasswordExpiresAt).toBeNull();
      expect(await bcrypt.compare('new-password', saved.passwordHash)).toBe(
        true,
      );
    });

    it('rejects when the user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.setNewPassword('missing', 'new-password'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('seedCoachIfMissing', () => {
    function mockInsertQueryBuilder(identifiers: unknown[]) {
      const qb: Record<string, jest.Mock> = {};
      qb.insert = jest.fn(() => qb);
      qb.into = jest.fn(() => qb);
      qb.values = jest.fn(() => qb);
      qb.orIgnore = jest.fn(() => qb);
      qb.execute = jest.fn(() => Promise.resolve({ identifiers }));
      return qb;
    }

    it('returns true and hashes the password when the insert wins the race', async () => {
      const qb = mockInsertQueryBuilder([{ id: 'new-id' }]);
      repo.createQueryBuilder.mockReturnValue(qb);

      const created = await service.seedCoachIfMissing(
        'coach@example.com',
        'CoachPassword123',
      );

      expect(created).toBe(true);
      const valuesCalls = qb.values.mock.calls as [PartialUser][];
      const values = valuesCalls[0][0];
      expect(values.email).toBe('coach@example.com');
      expect(values.role).toBe(Role.COACH);
      expect(
        await bcrypt.compare('CoachPassword123', values.passwordHash!),
      ).toBe(true);
    });

    it('returns false when another instance already won the race (ON CONFLICT DO NOTHING)', async () => {
      const qb = mockInsertQueryBuilder([]);
      repo.createQueryBuilder.mockReturnValue(qb);

      const created = await service.seedCoachIfMissing(
        'coach@example.com',
        'CoachPassword123',
      );

      expect(created).toBe(false);
    });
  });

  describe('resetPassword', () => {
    it('sets a new temporary password and forces a password change', async () => {
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'user1@example.com',
        passwordHash: 'old-hash',
      });

      const temporaryPassword = await service.resetPassword('user-1');

      const saved = repo.save.mock.calls[0][0];
      expect(saved.mustChangePassword).toBe(true);
      expect(saved.tempPasswordExpiresAt).toBeInstanceOf(Date);
      expect(await bcrypt.compare(temporaryPassword, saved.passwordHash)).toBe(
        true,
      );
      expect(email.sendTemporaryPassword).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user1@example.com',
          temporaryPassword,
        }),
      );
    });
  });

  describe('resetPassword (invitación)', () => {
    it('includes the name and the coachee guide when invited as a coachee', async () => {
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'user1@example.com',
        passwordHash: 'old-hash',
      });

      await service.resetPassword('user-1', {
        nombre: 'Rodrigo Peña',
        incluirGuia: true,
      });

      expect(email.sendTemporaryPassword).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Rodrigo Peña',
          guideUrl: expect.stringContaining('/guia-coachee') as string,
        }),
      );
    });
  });

  describe('findAll', () => {
    it('lists users ordered by email', async () => {
      repo.find.mockResolvedValue([{ id: 'u1', email: 'a@example.com' }]);

      const users = await service.findAll();

      expect(users).toEqual([{ id: 'u1', email: 'a@example.com' }]);
      expect(repo.find).toHaveBeenCalledWith({
        order: { email: 'ASC' },
        relations: { empresa: true },
      });
    });
  });

  describe('findAllByRole', () => {
    it('lists users filtered by role', async () => {
      repo.find.mockResolvedValue([{ id: 'coach-1', role: Role.COACH }]);

      const users = await service.findAllByRole(Role.COACH);

      expect(users).toEqual([{ id: 'coach-1', role: Role.COACH }]);
      expect(repo.find).toHaveBeenCalledWith({ where: { role: Role.COACH } });
    });
  });

  describe('setActivo', () => {
    it('throws NotFoundException when the user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.setActivo('missing', false)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('updates isActive and saves', async () => {
      repo.findOne.mockResolvedValue({ id: 'u1', isActive: true });

      const user = await service.setActivo('u1', false);

      expect(user.isActive).toBe(false);
    });
  });

  describe('remove', () => {
    it('deletes the user', async () => {
      repo.findOne.mockResolvedValue({ id: 'u1', role: Role.COACH });

      await service.remove('u1', 'actor-1');

      expect(repo.remove).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'u1' }),
      );
    });

    it('rejects deleting your own account', async () => {
      repo.findOne.mockResolvedValue({ id: 'actor-1', role: Role.COACH });

      await expect(service.remove('actor-1', 'actor-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(repo.remove).not.toHaveBeenCalled();
    });

    it('rejects deleting a coachee-role user directly', async () => {
      repo.findOne.mockResolvedValue({ id: 'u1', role: Role.COACHEE });

      await expect(service.remove('u1', 'actor-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(repo.remove).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove('missing', 'actor-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('removeById', () => {
    it('deletes the user by id without guards', async () => {
      await service.removeById('u1');

      expect(repo.delete).toHaveBeenCalledWith('u1');
    });
  });

  describe('revocación de sesiones', () => {
    it('resetPassword cierra las sesiones del usuario', async () => {
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'u@x.cl',
        mustChangePassword: false,
      });

      await service.resetPassword('user-1');

      expect(sessions.revokeAll).toHaveBeenCalledWith('user-1');
    });

    it('setActivo(false) cierra las sesiones; setActivo(true) no', async () => {
      repo.findOne.mockResolvedValue({ id: 'user-1', isActive: true });

      await service.setActivo('user-1', true);
      expect(sessions.revokeAll).not.toHaveBeenCalled();

      await service.setActivo('user-1', false);
      expect(sessions.revokeAll).toHaveBeenCalledWith('user-1');
    });

    it('removeById cierra las sesiones del usuario eliminado', async () => {
      repo.delete = jest.fn().mockResolvedValue(undefined);

      await service.removeById('user-1');

      expect(sessions.revokeAll).toHaveBeenCalledWith('user-1');
    });
  });
});
