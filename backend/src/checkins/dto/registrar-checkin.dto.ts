import { IsInt, Max, Min } from 'class-validator';

export class RegistrarCheckinDto {
  @IsInt()
  @Min(1)
  @Max(10)
  valor: number;
}
