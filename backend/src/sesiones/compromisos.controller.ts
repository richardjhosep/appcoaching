import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CompromisosService } from './compromisos.service';
import { MarcarCompromisoDto } from './dto/marcar-compromiso.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { Role } from '../auth/enums/role.enum';

// Privados del coachee: el coacheeId siempre sale del JWT, nunca de un parámetro.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.COACHEE)
@Controller('compromisos')
export class CompromisosController {
  constructor(private readonly compromisos: CompromisosService) {}

  @Get('mios')
  mios(@CurrentUser() actor: AuthenticatedUser) {
    return this.compromisos.mios(actor.id);
  }

  @Patch(':id/cumplido')
  marcar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarcarCompromisoDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.compromisos.marcar(actor.id, id, dto.cumplido);
  }
}
