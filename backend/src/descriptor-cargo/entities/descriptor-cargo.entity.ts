import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Coachee } from '../../coachees/entities/coachee.entity';
import { ResponsabilidadCargo } from './responsabilidad-cargo.entity';

/**
 * Descriptor del cargo de un coachee, transcrito de la ficha que entrega su empresa (ej. los
 * "Descriptor de cargo" de Ferronor): encabezado, misión y la tabla de responsabilidades.
 * Uno por coachee.
 */
@Entity('descriptores_cargo')
export class DescriptorCargo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'coachee_id', type: 'uuid', unique: true })
  coacheeId: string;

  @OneToOne(() => Coachee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coachee_id' })
  coachee?: Coachee;

  @Column({ type: 'varchar', nullable: true })
  puesto: string | null;

  // Código y versión tal como figuran en la ficha (ej. "MEJ-DC-RRHH-26", "04").
  @Column({ type: 'varchar', nullable: true })
  codigo: string | null;

  @Column({ type: 'varchar', nullable: true })
  version: string | null;

  @Column({ type: 'text', nullable: true })
  mision: string | null;

  @OneToMany(() => ResponsabilidadCargo, (r) => r.descriptor)
  responsabilidades?: ResponsabilidadCargo[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
