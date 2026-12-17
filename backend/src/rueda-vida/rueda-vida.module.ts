import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RuedaVida } from './entities/rueda-vida.entity';
import { RuedaVidaService } from './rueda-vida.service';
import { RuedaVidaController } from './rueda-vida.controller';
import { CoacheesModule } from '../coachees/coachees.module';

@Module({
  imports: [TypeOrmModule.forFeature([RuedaVida]), CoacheesModule],
  providers: [RuedaVidaService],
  controllers: [RuedaVidaController],
})
export class RuedaVidaModule {}
