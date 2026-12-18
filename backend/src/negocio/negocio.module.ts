import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Sesion } from '../sesiones/entities/sesion.entity';
import { PostSesion } from '../sesiones/entities/post-sesion.entity';
import { SolicitudReagendamiento } from '../sesiones/entities/solicitud-reagendamiento.entity';
import { Empresa } from '../empresas/entities/empresa.entity';
import { Coachee } from '../coachees/entities/coachee.entity';
import { Logro } from '../seguimiento/entities/logro.entity';
import { SolicitudProceso } from '../satisfaccion/entities/solicitud-proceso.entity';
import { CicloCoaching } from '../ciclos/entities/ciclo-coaching.entity';
import { DisponibilidadCoach } from '../sesiones/entities/disponibilidad-coach.entity';
import { NegocioService } from './negocio.service';
import { SeguimientoEquipoService } from './seguimiento-equipo.service';
import { NegocioController } from './negocio.controller';
import { CiclosModule } from '../ciclos/ciclos.module';
import { SeguimientoModule } from '../seguimiento/seguimiento.module';
import { EmailModule } from '../email/email.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { IndicadoresModule } from '../indicadores/indicadores.module';
import { CoacheesModule } from '../coachees/coachees.module';
import { PlanesDesarrolloModule } from '../planes-desarrollo/planes-desarrollo.module';
import { SesionesModule } from '../sesiones/sesiones.module';
import { RetroalimentacionModule } from '../retroalimentacion/retroalimentacion.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Sesion,
      PostSesion,
      Empresa,
      Coachee,
      Logro,
      SolicitudProceso,
      SolicitudReagendamiento,
      CicloCoaching,
      DisponibilidadCoach,
    ]),
    CiclosModule,
    SeguimientoModule,
    EmailModule,
    EmpresasModule,
    IndicadoresModule,
    CoacheesModule,
    PlanesDesarrolloModule,
    SesionesModule,
    RetroalimentacionModule,
  ],
  providers: [NegocioService, SeguimientoEquipoService],
  controllers: [NegocioController],
})
export class NegocioModule {}
