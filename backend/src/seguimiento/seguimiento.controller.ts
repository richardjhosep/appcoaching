import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SeguimientoService } from './seguimiento.service';
import { CoacheesService } from '../coachees/coachees.service';
import { AuditService } from '../audit/audit.service';
import { CreateLogroDto } from './dto/create-logro.dto';
import { CreateEntradaDiarioDto } from './dto/create-entrada-diario.dto';
import { CreateAutoevaluacionDto } from './dto/create-autoevaluacion.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('seguimiento')
export class SeguimientoController {
  constructor(
    private readonly seguimiento: SeguimientoService,
    private readonly coachees: CoacheesService,
    private readonly audit: AuditService,
  ) {}

  @Roles(Role.COACHEE)
  @Post('logros')
  addLogro(
    @Body() dto: CreateLogroDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.seguimiento.addLogroOwn(actor.id, dto);
  }

  @Roles(Role.COACHEE)
  @Get('logros/me')
  listMyLogros(@CurrentUser() actor: AuthenticatedUser) {
    return this.seguimiento.listLogrosOwn(actor.id);
  }

  @Roles(Role.COACHEE)
  @Delete('logros/me/:id')
  removeMyLogro(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.seguimiento.removeLogroOwn(actor.id, id);
  }

  @Roles(Role.COACH, Role.EMPRESA)
  @Get('logros/:coacheeId')
  async logrosForCoachee(
    @Param('coacheeId') coacheeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    await this.coachees.findOneForActor(coacheeId, actor);
    return this.seguimiento.listLogrosForCoachee(coacheeId);
  }

  @Roles(Role.COACHEE)
  @Get('diario/me')
  async listMyDiario(@CurrentUser() actor: AuthenticatedUser) {
    const entradas = await this.seguimiento.listEntradasDiarioOwn(actor.id);
    // En "Ver como" quien lee el diario no es el titular (Ley 21.719).
    if (actor.impersonadoPor && entradas.length > 0) {
      await this.audit.record('DATOS_SENSIBLES_CONSULTADOS', {
        userId: actor.impersonadoPor,
        targetType: 'User',
        targetId: actor.id,
        metadata: { dato: 'diario', via: 'ver_como' },
      });
    }
    return entradas;
  }

  @Roles(Role.COACHEE)
  @Post('diario')
  addDiario(
    @Body() dto: CreateEntradaDiarioDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.seguimiento.addEntradaDiarioOwn(actor.id, dto);
  }

  @Roles(Role.COACHEE)
  @Get('avance/me')
  async avanceMio(@CurrentUser() actor: AuthenticatedUser) {
    return { avance: await this.seguimiento.avanceGeneralOwn(actor.id) };
  }

  @Roles(Role.COACH, Role.EMPRESA)
  @Get('avance/:coacheeId')
  async avanceDeCoachee(
    @Param('coacheeId') coacheeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    await this.coachees.findOneForActor(coacheeId, actor);
    return {
      avance: await this.seguimiento.avanceGeneralForCoachee(coacheeId),
    };
  }

  @Roles(Role.COACHEE)
  @Get('linea-progreso/me')
  lineaProgresoMia(@CurrentUser() actor: AuthenticatedUser) {
    return this.seguimiento.lineaProgresoOwn(actor.id);
  }

  @Roles(Role.COACH, Role.EMPRESA)
  @Get('linea-progreso/:coacheeId')
  async lineaProgresoDeCoachee(
    @Param('coacheeId') coacheeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    await this.coachees.findOneForActor(coacheeId, actor);
    return this.seguimiento.lineaProgresoForCoachee(coacheeId);
  }

  @Roles(Role.COACHEE)
  @Post('autoevaluaciones')
  addAutoevaluacion(
    @Body() dto: CreateAutoevaluacionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.seguimiento.addAutoevaluacionOwn(actor.id, dto);
  }

  @Roles(Role.COACHEE)
  @Get('autoevaluaciones/me')
  listMyAutoevaluaciones(@CurrentUser() actor: AuthenticatedUser) {
    return this.seguimiento.listAutoevaluacionesOwn(actor.id);
  }

  @Roles(Role.COACH, Role.EMPRESA)
  @Get('autoevaluaciones/:coacheeId')
  async autoevaluacionesDeCoachee(
    @Param('coacheeId') coacheeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    await this.coachees.findOneForActor(coacheeId, actor);
    return this.seguimiento.listAutoevaluacionesForCoachee(coacheeId);
  }
}
