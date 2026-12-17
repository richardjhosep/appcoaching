import { MigrationInterface, QueryRunner } from 'typeorm';

// Compromisos del coachee como filas (para poder marcarlos cumplidos). En bases donde una
// migración antigua ya creó la tabla, no hace nada; el relleno solo copia las líneas del texto
// existente que todavía no tienen fila.
export class CompromisosCoachee1789010000000 implements MigrationInterface {
  name = 'CompromisosCoachee1789010000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "compromisos_coachee" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "coachee_id" uuid NOT NULL,
        "sesion_id" uuid NOT NULL,
        "texto" character varying(300) NOT NULL,
        "fecha_limite" date,
        "cumplido_en" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_compromisos_coachee" PRIMARY KEY ("id"),
        CONSTRAINT "FK_compromisos_coachee_coachee" FOREIGN KEY ("coachee_id") REFERENCES "coachees"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_compromisos_coachee_sesion" FOREIGN KEY ("sesion_id") REFERENCES "sesiones"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_compromisos_coachee_coachee" ON "compromisos_coachee" ("coachee_id")`,
    );
    await queryRunner.query(`
      INSERT INTO "compromisos_coachee" ("coachee_id", "sesion_id", "texto")
      SELECT s."coachee_id", p."sesion_id", left(l.linea, 300)
      FROM "post_sesiones" p
      JOIN "sesiones" s ON s."id" = p."sesion_id"
      CROSS JOIN LATERAL (
        SELECT DISTINCT btrim(regexp_replace(x, '^\\s*([-*•·]|\\d+[.)])\\s*', '')) AS linea
        FROM unnest(regexp_split_to_array(p."compromisos", E'\\r?\\n')) AS x
      ) l
      WHERE p."compromisos" IS NOT NULL
        AND l.linea <> ''
        AND NOT EXISTS (
          SELECT 1 FROM "compromisos_coachee" c
          WHERE c."sesion_id" = p."sesion_id" AND c."texto" = left(l.linea, 300)
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "compromisos_coachee"`);
  }
}
