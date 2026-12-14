import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ResponsabilidadCargo } from './responsabilidad-cargo.entity';

// Cada autoevaluación se agrega, no reemplaza: así queda la evolución en el tiempo.
@Entity('autoevaluaciones_responsabilidad')
export class AutoevaluacionResponsabilidad {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'responsabilidad_id', type: 'uuid' })
  responsabilidadId: string;

  @ManyToOne(() => ResponsabilidadCargo, (r) => r.autoevaluaciones, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'responsabilidad_id' })
  responsabilidad?: ResponsabilidadCargo;

  @Column({ type: 'smallint' })
  nivel: number;

  @Column({ type: 'text', nullable: true })
  comentario: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
