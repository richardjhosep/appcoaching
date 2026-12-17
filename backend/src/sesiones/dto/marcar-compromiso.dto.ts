import { IsBoolean } from 'class-validator';

export class MarcarCompromisoDto {
  @IsBoolean()
  cumplido: boolean;
}
