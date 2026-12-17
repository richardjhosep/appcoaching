import { MigrationInterface, QueryRunner } from 'typeorm';

// Recordatorios automáticos: cada sesión guarda cuándo se avisó al coachee (para no repetir) y
// la campana gana un tipo nuevo, "sesion_proxima".
export class RecordatorioSesionProxima1789020000000 implements MigrationInterface {
  name = 'RecordatorioSesionProxima1789020000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sesiones" ADD COLUMN IF NOT EXISTS "recordatorio_enviado_en" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TYPE "notificaciones_tipo_enum" ADD VALUE IF NOT EXISTS 'sesion_proxima'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sesiones" DROP COLUMN IF EXISTS "recordatorio_enviado_en"`,
    );
    // Postgres no permite quitar un valor de un enum; el valor sobrante es inofensivo.
  }
}
