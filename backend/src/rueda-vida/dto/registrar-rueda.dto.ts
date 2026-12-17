import { IsObject } from 'class-validator';

export class RegistrarRuedaDto {
  // El contenido (las 8 áreas, enteros de 1 a 10) se valida en el servicio.
  @IsObject()
  puntajes: Record<string, number>;
}
