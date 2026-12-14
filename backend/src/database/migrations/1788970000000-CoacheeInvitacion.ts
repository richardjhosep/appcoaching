import { MigrationInterface, QueryRunner } from 'typeorm';

export class CoacheeInvitacion1788970000000 implements MigrationInterface {
  name = 'CoacheeInvitacion1788970000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coachees" ADD COLUMN "invitacion_enviada_en" TIMESTAMP WITH TIME ZONE`,
    );
    // Todos los coachees existentes ya recibieron el correo al crearse.
    await queryRunner.query(
      `UPDATE "coachees" SET "invitacion_enviada_en" = "created_at"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coachees" DROP COLUMN "invitacion_enviada_en"`,
    );
  }
}
