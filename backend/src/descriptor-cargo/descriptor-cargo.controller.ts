import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { DescriptorCargoService } from './descriptor-cargo.service';
import { GuardarDescriptorDto } from './dto/guardar-descriptor.dto';
import { AutoevaluarDto } from './dto/autoevaluar.dto';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

// El coach arma la tabla y ve las autoevaluaciones; el coachee solo se autoevalúa. La empresa no
// tiene rutas acá: la autoevaluación es del coachee.
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('descriptor-cargo')
export class DescriptorCargoController {
  constructor(
    private readonly descriptor: DescriptorCargoService,
    private readonly audit: AuditService,
  ) {}

  @Roles(Role.COACHEE)
  @Get('me')
  obtenerPropio(@CurrentUser() actor: AuthenticatedUser) {
    return this.descriptor.obtenerPropio(actor.id);
  }

  @Roles(Role.COACHEE)
  @Post('me/responsabilidades/:id/autoevaluacion')
  autoevaluar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AutoevaluarDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.descriptor.autoevaluar(actor.id, id, dto);
  }

  @Roles(Role.COACH)
  @Get('coachee/:coacheeId')
  obtener(@Param('coacheeId', ParseUUIDPipe) coacheeId: string) {
    return this.descriptor.obtener(coacheeId);
  }

  @Roles(Role.COACH)
  @Put('coachee/:coacheeId')
  async guardar(
    @Param('coacheeId', ParseUUIDPipe) coacheeId: string,
    @Body() dto: GuardarDescriptorDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const resultado = await this.descriptor.guardar(coacheeId, dto);
    await this.audit.record('DESCRIPTOR_CARGO_ACTUALIZADO', {
      userId: actor.id,
      targetType: 'Coachee',
      targetId: coacheeId,
      metadata: { responsabilidades: resultado.responsabilidades.length },
    });
    return resultado;
  }
}
