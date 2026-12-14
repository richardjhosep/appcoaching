import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DescriptorCargo } from './descriptor-cargo.entity';
import { AutoevaluacionResponsabilidad } from './autoevaluacion-responsabilidad.entity';

// Una fila de la tabla del descriptor: ¿qué hace? / ¿para qué? / ¿cómo lo hace?
@Entity('responsabilidades_cargo')
export class ResponsabilidadCargo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'descriptor_id', type: 'uuid' })
  descriptorId: string;

  @ManyToOne(() => DescriptorCargo, (d) => d.responsabilidades, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'descriptor_id' })
  descriptor?: DescriptorCargo;

  @Column({ type: 'int' })
  orden: number;

  @Column({ type: 'text' })
  accion: string;

  @Column({ name: 'resultado_esperado', type: 'text', default: '' })
  resultadoEsperado: string;

  @Column({ type: 'text', default: '' })
  tareas: string;

  @OneToMany(() => AutoevaluacionResponsabilidad, (a) => a.responsabilidad)
  autoevaluaciones?: AutoevaluacionResponsabilidad[];
}
