import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { User } from './entities/user.entity';
import { Role } from '../auth/enums/role.enum';
import { EmpresasService } from '../empresas/empresas.service';
import { EmailService } from '../email/email.service';
import { SessionRevocationService } from '../redis/session-revocation.service';

const TEMP_PASSWORD_LENGTH = 12;
const TEMP_PASSWORD_TTL_HOURS = 48;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
    private readonly empresas: EmpresasService,
    private readonly email: EmailService,
    private readonly sessions: SessionRevocationService,
  ) {}

  private tempPasswordExpiry(): Date {
    return new Date(Date.now() + TEMP_PASSWORD_TTL_HOURS * 60 * 60 * 1000);
  }

  private notifyTemporaryPassword(
    to: string,
    temporaryPassword: string,
    nombre?: string | null,
    includeGuideLink?: boolean,
  ): void {
    const frontendUrl = this.config.get<string>('frontendUrl');
    void this.email.sendTemporaryPassword({
      to,
      nombre,
      temporaryPassword,
      loginUrl: `${frontendUrl}/login`,
      guideUrl: includeGuideLink ? `${frontendUrl}/guia-coachee` : undefined,
    });
  }

  private generateTempPassword(): string {
    return randomBytes(TEMP_PASSWORD_LENGTH)
      .toString('base64url')
      .slice(0, TEMP_PASSWORD_LENGTH);
  }

  private hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.config.get<number>('bcryptRounds') ?? 12);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id } });
  }

  findAll(): Promise<User[]> {
    return this.users.find({
      order: { email: 'ASC' },
      relations: { empresa: true },
    });
  }

  async setActivo(id: string, isActive: boolean): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    user.isActive = isActive;
    const guardado = await this.users.save(user);
    if (!isActive) {
      await this.sessions.revokeAll(id);
    }
    return guardado;
  }

  hasAnyWithRole(role: Role): Promise<boolean> {
    return this.users.exists({ where: { role } });
  }

  findAllByRole(role: Role): Promise<User[]> {
    return this.users.find({ where: { role } });
  }

  /**
   * Atomic upsert-if-absent for the bootstrap coach seed: several app instances
   * can start concurrently against the same database (e.g. parallel e2e suites),
   * so a check-then-insert on `hasAnyWithRole` would race. `ON CONFLICT (email)
   * DO NOTHING` makes only one insert win regardless of how many instances try.
   */
  async seedCoachIfMissing(email: string, password: string): Promise<boolean> {
    const passwordHash = await this.hash(password);
    const result = await this.users
      .createQueryBuilder()
      .insert()
      .into(User)
      .values({
        email,
        role: Role.COACH,
        passwordHash,
        mustChangePassword: false,
        empresaId: null,
      })
      .orIgnore()
      .execute();
    return result.identifiers.length > 0;
  }

  async createUser(
    email: string,
    role: Role,
    options: {
      password?: string;
      mustChangePassword?: boolean;
      empresaId?: string | null;
      nombre?: string | null;
      // false = crear la cuenta sin enviar el correo (se invita después con resetPassword).
      enviarCorreo?: boolean;
    } = {},
  ): Promise<{ user: User; temporaryPassword: string | null }> {
    const existing = await this.findByEmail(email);
    if (existing) {
      throw new ConflictException(
        'Ya existe un usuario con ese correo electrónico.',
      );
    }

    let empresaId: string | null = null;
    if (role === Role.EMPRESA) {
      if (!options.empresaId) {
        throw new BadRequestException(
          'empresaId is required for the EMPRESA role',
        );
      }
      if (!(await this.empresas.exists(options.empresaId))) {
        throw new NotFoundException('Empresa no encontrada.');
      }
      empresaId = options.empresaId;
    }

    const enviarCorreo = options.enviarCorreo ?? true;
    const isTemporary = !options.password;
    const temporaryPassword = options.password ?? this.generateTempPassword();
    const passwordHash = await this.hash(temporaryPassword);

    const user = await this.users.save(
      this.users.create({
        email,
        role,
        passwordHash,
        empresaId,
        mustChangePassword: options.mustChangePassword ?? isTemporary,
        // Sin correo no hay quien conozca la clave: el plazo corre desde que se invita.
        tempPasswordExpiresAt:
          isTemporary && enviarCorreo ? this.tempPasswordExpiry() : null,
      }),
    );

    if (isTemporary && enviarCorreo) {
      this.notifyTemporaryPassword(
        email,
        temporaryPassword,
        options.nombre,
        role === Role.COACHEE,
      );
    }

    return {
      user,
      temporaryPassword: isTemporary && enviarCorreo ? temporaryPassword : null,
    };
  }

  private async applyNewPassword(
    user: User,
    newPassword: string,
  ): Promise<void> {
    user.passwordHash = await this.hash(newPassword);
    user.mustChangePassword = false;
    user.tempPasswordExpiresAt = null;
    await this.users.save(user);
    // Una contraseña nueva invalida toda sesión abierta con la anterior.
    await this.sessions.revokeAll(user.id);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('La contraseña actual es incorrecta.');
    }
    await this.applyNewPassword(user, newPassword);
  }

  /**
   * Fija una contraseña nueva sin conocer la actual — usado por el reseteo
   * vía enlace de correo (AuthService.resetPasswordWithToken), donde ya se
   * validó la identidad a través de un token de un solo uso, no de la
   * contraseña vigente.
   */
  async setNewPassword(userId: string, newPassword: string): Promise<void> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    await this.applyNewPassword(user, newPassword);
  }

  async resetPassword(
    userId: string,
    invitacion?: { nombre?: string | null; incluirGuia?: boolean },
  ): Promise<string> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    const temporaryPassword = this.generateTempPassword();
    user.passwordHash = await this.hash(temporaryPassword);
    user.mustChangePassword = true;
    user.tempPasswordExpiresAt = this.tempPasswordExpiry();
    await this.users.save(user);
    await this.sessions.revokeAll(user.id);
    this.notifyTemporaryPassword(
      user.email,
      temporaryPassword,
      invitacion?.nombre,
      invitacion?.incluirGuia,
    );
    return temporaryPassword;
  }

  async remove(id: string, actorId: string): Promise<string> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    if (user.id === actorId) {
      throw new ForbiddenException('No puedes eliminar tu propia cuenta.');
    }
    if (user.role === Role.COACHEE) {
      throw new ForbiddenException(
        'Elimina cuentas de coachee desde el Mantenedor de Coachees.',
      );
    }
    const email = user.email;
    await this.users.remove(user);
    await this.sessions.revokeAll(id);
    return email;
  }

  /**
   * Deletes a user by id without the actor/role guards from remove(). Used
   * internally by CoacheesService.remove(), which already ran its own
   * pre-delete safety checks; deleting the linked user here cascades (FK
   * ON DELETE CASCADE) to remove the coachee row.
   */
  async removeById(id: string): Promise<void> {
    await this.users.delete(id);
    await this.sessions.revokeAll(id);
  }
}
