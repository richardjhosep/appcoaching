import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ResponsabilidadDto {
  // Presente al editar una fila existente: conserva sus autoevaluaciones.
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  accion: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  resultadoEsperado?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  tareas?: string;
}

export class GuardarDescriptorDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  puesto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  codigo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  mision?: string;

  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => ResponsabilidadDto)
  responsabilidades: ResponsabilidadDto[];
}
