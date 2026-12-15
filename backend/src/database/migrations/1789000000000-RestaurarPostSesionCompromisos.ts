import { MigrationInterface, QueryRunner } from 'typeorm';

// Una migración anterior (CompromisosCoachee1788970000000, ya sin código fuente) eliminó la
// columna en algunas bases. La entidad PostSesion la sigue usando, así que se restaura de forma
// idempotente: en bases donde ya existe no hace nada.
export class RestaurarPostSesionCompromisos1789000000000 implements MigrationInterface {
  name = 'RestaurarPostSesionCompromisos1789000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "post_sesiones" ADD COLUMN IF NOT EXISTS "compromisos" text`,
    );
  }

  public async down(): Promise<void> {
    // Sin reversa: la columna pertenece a PostSesionCompromisos (migración 1788950000000)
  }
}
