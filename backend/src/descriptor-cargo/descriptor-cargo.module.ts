import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DescriptorCargo } from './entities/descriptor-cargo.entity';
import { ResponsabilidadCargo } from './entities/responsabilidad-cargo.entity';
import { AutoevaluacionResponsabilidad } from './entities/autoevaluacion-responsabilidad.entity';
import { DescriptorCargoService } from './descriptor-cargo.service';
import { DescriptorCargoController } from './descriptor-cargo.controller';
import { CoacheesModule } from '../coachees/coachees.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DescriptorCargo,
      ResponsabilidadCargo,
      AutoevaluacionResponsabilidad,
    ]),
    CoacheesModule,
    AuditModule,
  ],
  providers: [DescriptorCargoService],
  controllers: [DescriptorCargoController],
})
export class DescriptorCargoModule {}
