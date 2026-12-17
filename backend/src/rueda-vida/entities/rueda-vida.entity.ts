import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Coachee } from '../../coachees/entities/coachee.entity';

/** Una "foto" de la rueda de la vida del coachee: un puntaje de 1 a 10 por área. Privada. */
@Entity('ruedas_vida')
export class RuedaVida {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_ruedas_vida_coachee')
  @Column({ name: 'coachee_id', type: 'uuid' })
  coacheeId: string;

  @ManyToOne(() => Coachee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coachee_id' })
  coachee?: Coachee;

  @Column({ type: 'jsonb' })
  puntajes: Record<string, number>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
