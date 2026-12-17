import { MigrationInterface, QueryRunner } from 'typeorm';

export class CheckinsSemanales1789030000000 implements MigrationInterface {
  name = 'CheckinsSemanales1789030000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "checkins_semanales" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "coachee_id" uuid NOT NULL,
        "valor" smallint NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_checkins_semanales" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_checkins_semanales_valor" CHECK ("valor" BETWEEN 1 AND 10),
        CONSTRAINT "FK_checkins_semanales_coachee" FOREIGN KEY ("coachee_id") REFERENCES "coachees"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_checkins_semanales_coachee" ON "checkins_semanales" ("coachee_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "checkins_semanales"`);
  }
}
