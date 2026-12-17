import { MigrationInterface, QueryRunner } from 'typeorm';

export class RuedaVida1789050000000 implements MigrationInterface {
  name = 'RuedaVida1789050000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ruedas_vida" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "coachee_id" uuid NOT NULL,
        "puntajes" jsonb NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ruedas_vida" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ruedas_vida_coachee" FOREIGN KEY ("coachee_id") REFERENCES "coachees"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ruedas_vida_coachee" ON "ruedas_vida" ("coachee_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ruedas_vida"`);
  }
}
