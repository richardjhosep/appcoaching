import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CheckinsService } from './checkins.service';
import { RegistrarCheckinDto } from './dto/registrar-checkin.dto';
import { CompartirCheckinsDto } from './dto/compartir-checkins.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

// Privado del coachee (el coacheeId sale del JWT). El coach solo ve lo que el coachee comparte.
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('checkins')
export class CheckinsController {
  constructor(private readonly checkins: CheckinsService) {}

  @Roles(Role.COACHEE)
  @Get('mios')
  mios(@CurrentUser() actor: AuthenticatedUser) {
    return this.checkins.mios(actor.id);
  }

  @Roles(Role.COACHEE)
  @Post()
  registrar(
    @Body() dto: RegistrarCheckinDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.checkins.registrar(actor.id, dto.valor);
  }

  @Roles(Role.COACHEE)
  @Patch('compartir')
  compartir(
    @Body() dto: CompartirCheckinsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.checkins.compartir(actor.id, dto.compartir);
  }

  @Roles(Role.COACH)
  @Get('coachee/:coacheeId')
  paraCoach(
    @Param('coacheeId', ParseUUIDPipe) coacheeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.checkins.paraCoach(coacheeId, actor);
  }
}
