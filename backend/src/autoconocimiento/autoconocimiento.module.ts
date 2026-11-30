import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeccionAutoconocimientoCoachee } from './entities/seccion-autoconocimiento.entity';
import { AutoconocimientoService } from './autoconocimiento.service';
import { AutoconocimientoController } from './autoconocimiento.controller';
import { CoacheesModule } from '../coachees/coachees.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SeccionAutoconocimientoCoachee]),
    CoacheesModule,
    AuditModule,
  ],
  providers: [AutoconocimientoService],
  controllers: [AutoconocimientoController],
})
export class AutoconocimientoModule {}
