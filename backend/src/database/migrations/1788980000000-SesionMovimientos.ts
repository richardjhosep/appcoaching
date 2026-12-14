import { MigrationInterface, QueryRunner } from 'typeorm';

export class SesionMovimientos1788980000000 implements MigrationInterface {
  name = 'SesionMovimientos1788980000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "sesion_movimientos_tipo_enum" AS ENUM ('reagendada', 'cancelada')`,
    );
    await queryRunner.query(
      `CREATE TABLE "sesion_movimientos" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "sesion_id" uuid,
        "coachee_id" uuid NOT NULL,
        "tipo" "sesion_movimientos_tipo_enum" NOT NULL,
        "fecha_anterior" TIMESTAMP WITH TIME ZONE NOT NULL,
        "fecha_nueva" TIMESTAMP WITH TIME ZONE,
        "motivo" text,
        "origen" character varying(10) NOT NULL,
        "actor_user_id" uuid,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sesion_movimientos" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sesion_movimientos_coachee" FOREIGN KEY ("coachee_id") REFERENCES "coachees"("id") ON DELETE CASCADE
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sesion_movimientos_coachee" ON "sesion_movimientos" ("coachee_id", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "sesion_movimientos"`);
    await queryRunner.query(`DROP TYPE "sesion_movimientos_tipo_enum"`);
  }
}
