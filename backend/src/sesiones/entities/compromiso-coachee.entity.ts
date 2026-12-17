import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Coachee } from '../../coachees/entities/coachee.entity';
import { Sesion } from './sesion.entity';

/**
 * Un compromiso del coachee tras una sesión (una línea del cuadro "Mis compromisos"). Privado del
 * coachee: el coach no lo recibe. Se sincroniza desde el texto de `post_sesiones.compromisos`.
 */
@Entity('compromisos_coachee')
export class CompromisoCoachee {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_compromisos_coachee_coachee')
  @Column({ name: 'coachee_id', type: 'uuid' })
  coacheeId: string;

  @ManyToOne(() => Coachee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coachee_id' })
  coachee?: Coachee;

  @Column({ name: 'sesion_id', type: 'uuid' })
  sesionId: string;

  @ManyToOne(() => Sesion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sesion_id' })
  sesion?: Sesion;

  @Column({ type: 'varchar', length: 300 })
  texto: string;

  @Column({ name: 'fecha_limite', type: 'date', nullable: true })
  fechaLimite: string | null;

  @Column({ name: 'cumplido_en', type: 'timestamp', nullable: true })
  cumplidoEn: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
