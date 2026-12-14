import { MigrationInterface, QueryRunner } from 'typeorm';

export class DescriptorCargo1788990000000 implements MigrationInterface {
  name = 'DescriptorCargo1788990000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "descriptores_cargo" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "coachee_id" uuid NOT NULL,
        "puesto" character varying,
        "codigo" character varying,
        "version" character varying,
        "mision" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_descriptores_cargo" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_descriptores_cargo_coachee" UNIQUE ("coachee_id"),
        CONSTRAINT "FK_descriptores_cargo_coachee" FOREIGN KEY ("coachee_id") REFERENCES "coachees"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(`
      CREATE TABLE "responsabilidades_cargo" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "descriptor_id" uuid NOT NULL,
        "orden" integer NOT NULL,
        "accion" text NOT NULL,
        "resultado_esperado" text NOT NULL DEFAULT '',
        "tareas" text NOT NULL DEFAULT '',
        CONSTRAINT "PK_responsabilidades_cargo" PRIMARY KEY ("id"),
        CONSTRAINT "FK_responsabilidades_cargo_descriptor" FOREIGN KEY ("descriptor_id") REFERENCES "descriptores_cargo"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_responsabilidades_cargo_descriptor" ON "responsabilidades_cargo" ("descriptor_id", "orden")`,
    );
    await queryRunner.query(`
      CREATE TABLE "autoevaluaciones_responsabilidad" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "responsabilidad_id" uuid NOT NULL,
        "nivel" smallint NOT NULL,
        "comentario" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_autoevaluaciones_responsabilidad" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_autoevaluaciones_nivel" CHECK ("nivel" BETWEEN 1 AND 5),
        CONSTRAINT "FK_autoevaluaciones_responsabilidad" FOREIGN KEY ("responsabilidad_id") REFERENCES "responsabilidades_cargo"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_autoevaluaciones_responsabilidad" ON "autoevaluaciones_responsabilidad" ("responsabilidad_id", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "autoevaluaciones_responsabilidad"`);
    await queryRunner.query(`DROP TABLE "responsabilidades_cargo"`);
    await queryRunner.query(`DROP TABLE "descriptores_cargo"`);
  }
}
