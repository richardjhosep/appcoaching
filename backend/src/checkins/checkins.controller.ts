import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CheckinsService } from './checkins.service';
import { RegistrarCheckinDto } from './dto/registrar-checkin.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

// Privado del coachee: el coacheeId sale siempre del JWT.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.COACHEE)
@Controller('checkins')
export class CheckinsController {
  constructor(private readonly checkins: CheckinsService) {}

  @Get('mios')
  mios(@CurrentUser() actor: AuthenticatedUser) {
    return this.checkins.mios(actor.id);
  }

  @Post()
  registrar(
    @Body() dto: RegistrarCheckinDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.checkins.registrar(actor.id, dto.valor);
  }
}
