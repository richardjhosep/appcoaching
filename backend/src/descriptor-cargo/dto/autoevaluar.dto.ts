import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AutoevaluarDto {
  @IsInt()
  @Min(1)
  @Max(5)
  nivel: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comentario?: string;
}
