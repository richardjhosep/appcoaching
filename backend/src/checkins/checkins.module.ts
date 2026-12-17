import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckinSemanal } from './entities/checkin-semanal.entity';
import { CheckinsService } from './checkins.service';
import { CheckinsController } from './checkins.controller';
import { CoacheesModule } from '../coachees/coachees.module';

@Module({
  imports: [TypeOrmModule.forFeature([CheckinSemanal]), CoacheesModule],
  providers: [CheckinsService],
  controllers: [CheckinsController],
})
export class CheckinsModule {}
