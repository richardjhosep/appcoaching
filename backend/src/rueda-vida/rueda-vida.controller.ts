import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { RuedaVidaService } from './rueda-vida.service';
import { RegistrarRuedaDto } from './dto/registrar-rueda.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

// Herramienta 100% privada del coachee: el coacheeId sale siempre del JWT.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.COACHEE)
@Controller('rueda-vida')
export class RuedaVidaController {
  constructor(private readonly rueda: RuedaVidaService) {}

  @Get('mias')
  mias(@CurrentUser() actor: AuthenticatedUser) {
    return this.rueda.mias(actor.id);
  }

  @Post()
  registrar(
    @Body() dto: RegistrarRuedaDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.rueda.registrar(actor.id, dto.puntajes);
  }
}
