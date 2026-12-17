import { MigrationInterface, QueryRunner } from 'typeorm';

// Consentimiento propio del coachee para que su coach vea sus check-ins (apagado por defecto).
export class CompartirCheckins1789060000000 implements MigrationInterface {
  name = 'CompartirCheckins1789060000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coachees" ADD COLUMN IF NOT EXISTS "compartir_checkins_con_coach" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coachees" DROP COLUMN IF EXISTS "compartir_checkins_con_coach"`,
    );
  }
}
