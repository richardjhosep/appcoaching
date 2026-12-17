import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Coachee } from '../../coachees/entities/coachee.entity';
import { CicloCoaching } from '../../ciclos/entities/ciclo-coaching.entity';

@Entity('sesiones')
export class Sesion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'coachee_id', type: 'uuid' })
  coacheeId: string;

  @ManyToOne(() => Coachee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coachee_id' })
  coachee?: Coachee;

  @Column({ name: 'ciclo_id', type: 'uuid', nullable: true })
  cicloId: string | null;

  // Agrupa las sesiones generadas por una misma regla semanal (ver
  // SesionesService.crearSerie) — null para una sesión suelta, creada una a una como
  // siempre. No es una FK a ninguna tabla de "reglas de recurrencia": no existe tal
  // tabla, el patrón (día/hora) nunca se vuelve a consultar una vez generadas las
  // sesiones, solo sirve para agrupar "esta y las futuras" al reagendar/cancelar.
  @Column({ name: 'recurrencia_id', type: 'uuid', nullable: true })
  recurrenciaId: string | null;

  @ManyToOne(() => CicloCoaching, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'ciclo_id' })
  ciclo?: CicloCoaching;

  @Column({ name: 'fecha_hora', type: 'timestamptz' })
  fechaHora: Date;

  @Column({ name: 'link_videollamada', type: 'varchar', nullable: true })
  linkVideollamada: string | null;

  @Column({ name: 'resumen_compartido', type: 'text', nullable: true })
  resumenCompartido: string | null;

  @Column({ name: 'notas_privadas', type: 'text', nullable: true })
  notasPrivadas: string | null;

  // Registro estructurado de la sesión (plantilla real "Registro de Sesiones" del coach) —
  // separados de resumenCompartido/notasPrivadas porque son 3 columnas propias en esa plantilla.
  @Column({ name: 'tema_tratado', type: 'text', nullable: true })
  temaTratado: string | null;

  @Column({ name: 'ejercicios_aplicados', type: 'text', nullable: true })
  ejerciciosAplicados: string | null;

  @Column({ type: 'text', nullable: true })
  acuerdos: string | null;

  @Column({ type: 'boolean', nullable: true })
  asistio: boolean | null;

  // La pone el propio coachee (a diferencia de asistio, que el coach registra después de la
  // sesión) — confirma que va a asistir. Sin "desconfirmar": una vez confirmada, queda.
  @Column({ type: 'boolean', default: false })
  confirmada: boolean;

  // Cuándo se le avisó al coachee que la sesión está cerca (recordatorio automático); null =
  // todavía no. Evita avisar dos veces.
  @Column({
    name: 'recordatorio_enviado_en',
    type: 'timestamp',
    nullable: true,
  })
  recordatorioEnviadoEn: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
