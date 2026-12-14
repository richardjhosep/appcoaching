import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Coachee } from '../../coachees/entities/coachee.entity';

export enum TipoMovimientoSesion {
  REAGENDADA = 'reagendada',
  CANCELADA = 'cancelada',
}

/**
 * Bitácora de cambios de fecha de las sesiones: qué se movió, de cuándo a cuándo, quién lo
 * pidió y por qué. La sesión puede borrarse después (cancelada), así que no tiene FK a `sesiones`:
 * el registro sobrevive para poder comparar los reagendamientos de cada mes.
 */
@Entity('sesion_movimientos')
export class MovimientoSesion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'sesion_id', type: 'uuid', nullable: true })
  sesionId: string | null;

  @Column({ name: 'coachee_id', type: 'uuid' })
  coacheeId: string;

  @ManyToOne(() => Coachee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coachee_id' })
  coachee?: Coachee;

  @Column({ type: 'enum', enum: TipoMovimientoSesion })
  tipo: TipoMovimientoSesion;

  @Column({ name: 'fecha_anterior', type: 'timestamptz' })
  fechaAnterior: Date;

  // Null cuando la sesión se canceló sin nueva fecha.
  @Column({ name: 'fecha_nueva', type: 'timestamptz', nullable: true })
  fechaNueva: Date | null;

  @Column({ type: 'text', nullable: true })
  motivo: string | null;

  // Quién lo pidió: el coach de motu proprio o el coachee mediante una solicitud.
  @Column({ type: 'varchar', length: 10 })
  origen: 'coach' | 'coachee';

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
