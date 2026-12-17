import { IsBoolean } from 'class-validator';

export class CompartirCheckinsDto {
  @IsBoolean()
  compartir: boolean;
}
