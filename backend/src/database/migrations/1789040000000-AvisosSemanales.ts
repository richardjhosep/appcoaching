import { MigrationInterface, QueryRunner } from 'typeorm';

// Avisos automáticos semanales: cada coachee guarda cuándo se le avisó por última vez (para no
// repetir) y la campana gana el tipo "compromisos_pendientes".
export class AvisosSemanales1789040000000 implements MigrationInterface {
  name = 'AvisosSemanales1789040000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coachees" ADD COLUMN IF NOT EXISTS "ultimo_aviso_compromisos_en" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "coachees" ADD COLUMN IF NOT EXISTS "ultimo_resumen_semanal_en" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TYPE "notificaciones_tipo_enum" ADD VALUE IF NOT EXISTS 'compromisos_pendientes'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coachees" DROP COLUMN IF EXISTS "ultimo_aviso_compromisos_en"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coachees" DROP COLUMN IF EXISTS "ultimo_resumen_semanal_en"`,
    );
  }
}
