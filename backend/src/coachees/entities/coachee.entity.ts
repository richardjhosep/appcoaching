import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Empresa } from '../../empresas/entities/empresa.entity';
import { Moneda } from '../../common/moneda.enum';
import { numericTransformer } from '../../common/numeric-column.transformer';

@Entity('coachees')
export class Coachee {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nombre: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'empresa_id', type: 'uuid', nullable: true })
  empresaId: string | null;

  @ManyToOne(() => Empresa, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'empresa_id' })
  empresa?: Empresa | null;

  // `numeric`, mismo criterio que Empresa.tarifaHora: en UF el monto es fraccionario.
  // Solo aplica a un coachee independiente (sin empresa) — irrelevante en `tarifaPropiaMoneda`
  // cuando esto es null.
  @Column({
    name: 'tarifa_propia',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  tarifaPropia: number | null;

  @Column({
    name: 'tarifa_propia_moneda',
    type: 'enum',
    enum: Moneda,
    default: Moneda.CLP,
  })
  tarifaPropiaMoneda: Moneda;

  @Column({ name: 'jefe_directo', type: 'varchar', nullable: true })
  jefeDirecto: string | null;

  @Column({ name: 'objetivo_proceso', type: 'text', nullable: true })
  objetivoProceso: string | null;

  @Column({ type: 'varchar', nullable: true })
  telefono: string | null;

  @Column({ name: 'email_contacto', type: 'varchar', nullable: true })
  emailContacto: string | null;

  @Column({ name: 'area_gerencia', type: 'varchar', nullable: true })
  areaGerencia: string | null;

  // Posición dentro de la empresa (ej. "Jefe de Mantención") — texto libre.
  @Column({ type: 'varchar', nullable: true })
  cargo: string | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  // Consentimiento del propio coachee para que su coach vea sus check-ins semanales (privados
  // por defecto). Independiente de compartirPerfilConCoach.
  @Column({
    name: 'compartir_checkins_con_coach',
    type: 'boolean',
    default: false,
  })
  compartirCheckinsConCoach: boolean;

  // Avisos automáticos: cuándo se le avisó por última vez (null = nunca). Evitan repetir.
  @Column({
    name: 'ultimo_aviso_compromisos_en',
    type: 'timestamp',
    nullable: true,
  })
  ultimoAvisoCompromisosEn: Date | null;

  @Column({
    name: 'ultimo_resumen_semanal_en',
    type: 'timestamp',
    nullable: true,
  })
  ultimoResumenSemanalEn: Date | null;

  // Presentación personal del propio coachee — distinta de `consentimientoInformado`
  // (consentimiento legal del proceso de coaching, aceptado por link de correo). Esto es
  // información que el coachee agrega voluntariamente sobre sí mismo.
  @Column({ name: 'foto_path', type: 'varchar', nullable: true })
  fotoPath: string | null;

  @Column({ name: 'foto_nombre', type: 'varchar', nullable: true })
  fotoNombre: string | null;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  // Interruptor único (no granular por campo): si es falso, el coach no ve la foto ni la bio
  // en PerfilTab.vue — opt-in, mismo criterio por defecto que consentimientoInformado.
  @Column({
    name: 'compartir_perfil_con_coach',
    type: 'boolean',
    default: false,
  })
  compartirPerfilConCoach: boolean;

  // Cuándo se le envió el correo con sus credenciales de acceso. Null = la cuenta existe pero
  // todavía no se invitó (el coach decidió esperar a cargar materiales antes de avisarle).
  @Column({
    name: 'invitacion_enviada_en',
    type: 'timestamptz',
    nullable: true,
  })
  invitacionEnviadaEn: Date | null;

  @Column({ name: 'consentimiento_informado', type: 'boolean', default: false })
  consentimientoInformado: boolean;

  @Column({ name: 'consentimiento_fecha', type: 'timestamptz', nullable: true })
  consentimientoFecha: Date | null;

  // Consentimiento propio para datos sensibles (salud mental, vida afectiva, evaluaciones
  // psicométricas) — Ley 21.719. Se acepta y se revoca desde la app; `version` identifica el texto
  // que el coachee leyó, para poder pedirlo de nuevo si el texto cambia.
  @Column({ name: 'consentimiento_sensibles', type: 'boolean', default: false })
  consentimientoSensibles: boolean;

  @Column({
    name: 'consentimiento_sensibles_fecha',
    type: 'timestamptz',
    nullable: true,
  })
  consentimientoSensiblesFecha: Date | null;

  @Column({
    name: 'consentimiento_sensibles_version',
    type: 'varchar',
    nullable: true,
  })
  consentimientoSensiblesVersion: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
