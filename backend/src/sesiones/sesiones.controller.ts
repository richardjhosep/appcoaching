import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SesionesService } from './sesiones.service';
import { PostSesionesService } from './post-sesiones.service';
import { SolicitudesReagendamientoService } from './solicitudes-reagendamiento.service';
import { CoacheesService } from '../coachees/coachees.service';
import { CreateSesionDto } from './dto/create-sesion.dto';
import { CreateSerieSesionesDto } from './dto/create-serie-sesiones.dto';
import { UpdateSesionDto } from './dto/update-sesion.dto';
import { UpdatePostSesionDto } from './dto/update-post-sesion.dto';
import { UpdateCompromisosDto } from './dto/update-compromisos.dto';
import { CreateSolicitudDto } from './dto/create-solicitud.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import type { AuthenticatedUser } from '../auth/auth.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('sesiones')
export class SesionesController {
  constructor(
    private readonly sesiones: SesionesService,
    private readonly postSesiones: PostSesionesService,
    private readonly solicitudes: SolicitudesReagendamientoService,
    private readonly coachees: CoacheesService,
  ) {}

  @Roles(Role.COACH)
  @Post()
  create(@Body() dto: CreateSesionDto) {
    return this.sesiones.create(dto);
  }

  @Roles(Role.COACH)
  @Post('serie')
  crearSerie(@Body() dto: CreateSerieSesionesDto) {
    return this.sesiones.crearSerie(dto);
  }

  @Roles(Role.COACH)
  @Get()
  async findAll(@Query('coacheeId') coacheeId?: string) {
    const sesiones = await this.sesiones.findAllForCoach(coacheeId);
    // El aprendizaje y los compromisos son privados del coachee: el coach no los recibe.
    return this.withPostSesiones(sesiones, false);
  }

  @Roles(Role.COACHEE)
  @Get('me')
  async findMine(@CurrentUser() actor: AuthenticatedUser) {
    const sesiones = await this.sesiones.findAllForCoachee(actor.id);
    return this.withPostSesiones(sesiones, true);
  }

  @Roles(Role.COACHEE)
  @Get('me/reagendamientos')
  findMisReagendamientos(@CurrentUser() actor: AuthenticatedUser) {
    return this.solicitudes.findMine(actor.id);
  }

  @Roles(Role.COACHEE)
  @Get('me/proxima')
  findProxima(@CurrentUser() actor: AuthenticatedUser) {
    return this.sesiones.findProximaForCoachee(actor.id);
  }

  @Roles(Role.COACHEE)
  @Post(':id/confirmar')
  confirmar(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.sesiones.confirmar(id, actor.id);
  }

  @Roles(Role.COACHEE)
  @Post(':id/reagendamiento')
  solicitarReagendamiento(
    @Param('id') id: string,
    @Body() dto: CreateSolicitudDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.solicitudes.create(id, actor.id, dto.motivo);
  }

  @Roles(Role.COACHEE)
  @Patch(':id/post-sesion')
  guardarPostSesion(
    @Param('id') id: string,
    @Body() dto: UpdatePostSesionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.postSesiones.upsertOwn(actor.id, id, dto);
  }

  @Roles(Role.COACHEE)
  @Patch(':id/compromisos')
  guardarCompromisos(
    @Param('id') id: string,
    @Body() dto: UpdateCompromisosDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.postSesiones.guardarCompromisosOwn(
      actor.id,
      id,
      dto.compromisos,
    );
  }

  @Roles(Role.COACHEE)
  @Post(':id/post-sesion/publicar')
  publicarPostSesion(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.postSesiones.publicarOwn(actor.id, id);
  }

  private async withPostSesiones<T extends { id: string }>(
    sesiones: T[],
    incluirPrivados: boolean,
  ): Promise<Array<T & { postSesion: unknown }>> {
    return Promise.all(
      sesiones.map(async (sesion) => ({
        ...sesion,
        postSesion: incluirPrivados
          ? await this.postSesiones.findForSesion(sesion.id)
          : await this.postSesiones.findForSesionSinPrivados(sesion.id),
      })),
    );
  }

  // Declarada antes de ':id' — 'todas' es un segmento literal, no debe quedar atrás de un
  // sibling con :param al mismo nivel. Agenda global del coach: todas las sesiones de todos
  // los coachees, con el nombre de cada coachee (hoy WeekCalendar solo se usaba acotado a uno).
  @Roles(Role.COACH)
  @Get('todas')
  findTodasConCoachee() {
    return this.sesiones.findTodasConCoachee();
  }

  // Bitácora de reagendamientos y cancelaciones; solo el coach la ve. Antes de ':id'.
  @Roles(Role.COACH)
  @Get('movimientos')
  movimientos(
    @Query('mes') mes?: string,
    @Query('coacheeId') coacheeId?: string,
  ) {
    return this.sesiones.movimientosDelMes(mes, coacheeId);
  }

  // Declarada antes de ':id' por el mismo criterio — bloque "Esta semana" del dashboard.
  @Roles(Role.COACH)
  @Get('semana')
  findSemana(@Query('desde') desde: string, @Query('hasta') hasta: string) {
    return this.sesiones.findEnRangoConCoachee(
      new Date(desde),
      new Date(hasta),
    );
  }

  // Declarada antes de ':id' — 'coachee' es un segmento literal, no debe quedar atrás
  // de un sibling con :param al mismo nivel.
  @Roles(Role.COACH, Role.EMPRESA)
  @Get('coachee/:coacheeId/proxima')
  async proximaDeCoachee(
    @Param('coacheeId') coacheeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    await this.coachees.findOneForActor(coacheeId, actor);
    return this.sesiones.findProximaForCoacheeId(coacheeId);
  }

  @Roles(Role.COACH)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.sesiones.findOneFull(id);
  }

  @Roles(Role.COACH)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSesionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.sesiones.update(id, dto, { actorUserId: actor.id });
  }

  @Roles(Role.COACH)
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Query('aplicarASerie') aplicarASerie?: string,
  ) {
    return this.sesiones.remove(id, aplicarASerie === 'true', actor.id);
  }
}
