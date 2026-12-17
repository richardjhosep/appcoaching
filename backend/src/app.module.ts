import { ClassSerializerInterceptor, Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { SpanishThrottlerGuard } from './common/spanish-throttler.guard';
import configuration from './config/configuration';
import { validateEnv } from './config/validate-env';
import { HealthModule } from './health/health.module';
import { RedisModule } from './redis/redis.module';
import { UsersModule } from './users/users.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { SeedModule } from './seed/seed.module';
import { EmpresasModule } from './empresas/empresas.module';
import { CoacheesModule } from './coachees/coachees.module';
import { PrivacidadModule } from './privacidad/privacidad.module';
import { SesionesModule } from './sesiones/sesiones.module';
import { CompetenciasModule } from './competencias/competencias.module';
import { PlanesDesarrolloModule } from './planes-desarrollo/planes-desarrollo.module';
import { SeguimientoModule } from './seguimiento/seguimiento.module';
import { CheckinsModule } from './checkins/checkins.module';
import { RuedaVidaModule } from './rueda-vida/rueda-vida.module';
import { RecursosModule } from './recursos/recursos.module';
import { CiclosModule } from './ciclos/ciclos.module';
import { NegocioModule } from './negocio/negocio.module';
import { LegalModule } from './legal/legal.module';
import { BusquedaModule } from './busqueda/busqueda.module';
import { SatisfaccionModule } from './satisfaccion/satisfaccion.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { QuizModule } from './quiz/quiz.module';
import { FlashcardsModule } from './flashcards/flashcards.module';
import { MapasModule } from './mapas/mapas.module';
import { AutoconocimientoModule } from './autoconocimiento/autoconocimiento.module';
import { DescriptorCargoModule } from './descriptor-cargo/descriptor-cargo.module';
import { MapasPersonalesModule } from './mapas-personales/mapas-personales.module';
import { PizarraModule } from './pizarra/pizarra.module';
import { RecursosPersonalesModule } from './recursos-personales/recursos-personales.module';
import { DocumentosCoacheeModule } from './documentos-coachee/documentos-coachee.module';
import { IndicadoresModule } from './indicadores/indicadores.module';
import { RetroalimentacionModule } from './retroalimentacion/retroalimentacion.module';
import { EjerciciosModule } from './ejercicios/ejercicios.module';
import { TestEstiloModule } from './test-estilo/test-estilo.module';
import { PerfilCoachModule } from './perfil-coach/perfil-coach.module';
import { ConfiguracionModule } from './configuracion/configuracion.module';
import { ProspectosModule } from './prospectos/prospectos.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    // Límite GLOBAL por defecto (por cliente, 1 min). Un dashboard hace decenas de llamadas
    // en paralelo (empresa: ~4 por coachee; coach: 14), así que 20/min devolvía 429 con
    // equipos de 5+ personas. Las rutas sensibles mantienen su @Throttle propio y estricto
    // (login/refresh/reset 5/min, consentimiento 10-20/min).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.user'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.name'),
        synchronize: false,
        autoLoadEntities: true,
      }),
    }),
    HealthModule,
    RedisModule,
    UsersModule,
    AuditModule,
    AuthModule,
    SeedModule,
    EmpresasModule,
    CoacheesModule,
    PrivacidadModule,
    ProspectosModule,
    SesionesModule,
    CompetenciasModule,
    PlanesDesarrolloModule,
    SeguimientoModule,
    CheckinsModule,
    RuedaVidaModule,
    RecursosModule,
    CiclosModule,
    NegocioModule,
    LegalModule,
    BusquedaModule,
    SatisfaccionModule,
    NotificacionesModule,
    QuizModule,
    FlashcardsModule,
    MapasModule,
    MapasPersonalesModule,
    AutoconocimientoModule,
    DescriptorCargoModule,
    PizarraModule,
    RecursosPersonalesModule,
    DocumentosCoacheeModule,
    IndicadoresModule,
    RetroalimentacionModule,
    EjerciciosModule,
    TestEstiloModule,
    PerfilCoachModule,
    ConfiguracionModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: SpanishThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
  ],
})
export class AppModule {}
