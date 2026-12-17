import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Sesion } from './entities/sesion.entity';
import { PostSesion } from './entities/post-sesion.entity';
import { SolicitudReagendamiento } from './entities/solicitud-reagendamiento.entity';
import { DisponibilidadCoach } from './entities/disponibilidad-coach.entity';
import { SolicitudSesion } from './entities/solicitud-sesion.entity';
import { MovimientoSesion } from './entities/movimiento-sesion.entity';
import { CompromisoCoachee } from './entities/compromiso-coachee.entity';
import { CompromisosService } from './compromisos.service';
import { CompromisosController } from './compromisos.controller';
import { RecordatoriosSesionService } from './recordatorios-sesion.service';
import { AvisosSemanalesService } from './avisos-semanales.service';
import { Coachee } from '../coachees/entities/coachee.entity';
import { CicloCoaching } from '../ciclos/entities/ciclo-coaching.entity';
import { SesionesService } from './sesiones.service';
import { PostSesionesService } from './post-sesiones.service';
import { SesionesController } from './sesiones.controller';
import { SolicitudesReagendamientoService } from './solicitudes-reagendamiento.service';
import { SolicitudesReagendamientoController } from './solicitudes-reagendamiento.controller';
import { DisponibilidadService } from './disponibilidad.service';
import { DisponibilidadController } from './disponibilidad.controller';
import { SolicitudesSesionService } from './solicitudes-sesion.service';
import { SolicitudesSesionController } from './solicitudes-sesion.controller';
import { CoacheesModule } from '../coachees/coachees.module';
import { UsersModule } from '../users/users.module';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { EmailModule } from '../email/email.module';
import { ConfiguracionModule } from '../configuracion/configuracion.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Sesion,
      PostSesion,
      SolicitudReagendamiento,
      DisponibilidadCoach,
      SolicitudSesion,
      MovimientoSesion,
      CompromisoCoachee,
      Coachee,
      CicloCoaching,
    ]),
    CoacheesModule,
    UsersModule,
    NotificacionesModule,
    EmailModule,
    ConfiguracionModule,
  ],
  providers: [
    SesionesService,
    PostSesionesService,
    CompromisosService,
    RecordatoriosSesionService,
    AvisosSemanalesService,
    SolicitudesReagendamientoService,
    DisponibilidadService,
    SolicitudesSesionService,
  ],
  controllers: [
    CompromisosController,
    SesionesController,
    SolicitudesReagendamientoController,
    DisponibilidadController,
    SolicitudesSesionController,
  ],
  exports: [
    SesionesService,
    PostSesionesService,
    SolicitudesReagendamientoService,
    DisponibilidadService,
    SolicitudesSesionService,
  ],
})
export class SesionesModule {}
