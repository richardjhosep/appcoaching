import { apiRequest } from './client'
import type { Ciclo, ResultadoCiclo } from './ciclos'
import type { PlanDesarrollo } from './planesDesarrollo'
import type { Sesion } from './sesiones'
import type { RetroalimentacionCierre } from './retroalimentacion'

export interface EmpresaCobro {
  empresaId: string
  nombre: string
  pagada: boolean
  // Las que rigen (calculadas desde los ciclos, o manuales si horasFijas).
  horasContratadas: number | null
  horasFijas: boolean
  horasConsumidas: number
  ingresoDelPeriodo: number
  ingresoProyectado: number
}

export interface CoacheeCobro {
  coacheeId: string
  nombre: string
  empresaNombre: string | null
  horasRealizadas: number
  ingresoDelPeriodo: number
  ingresoProyectado: number
}

// Todos los coachees activos, con o sin actividad este mes y esté o no pagada su empresa.
export interface CoacheeCartera {
  coacheeId: string
  nombre: string
  empresaNombre: string | null
  empresaPagada: boolean | null
  totalSesiones: number | null
  sesionesRealizadas: number
  horasDelPeriodo: number
  montoAgendadoDelPeriodo: number
  ingresoConfirmadoDelPeriodo: number
}

export interface ResumenNegocio {
  porEmpresa: EmpresaCobro[]
  // El backend ya lo incluye (calcularResumenCobros() completo) — sólo faltaba declararlo acá.
  porCoachee: CoacheeCobro[]
  horasRealizadasTotal: number
  ingresoDelPeriodoTotal: number
  ingresoProyectadoTotal: number
  coacheesActivos: number
  carteraCoachees: CoacheeCartera[]
  satisfaccionPromedio: number | null
}

export interface AlertaCoachee {
  coacheeId: string
  nombre: string
}

export interface Alertas {
  ciclosPorVencer: Array<AlertaCoachee & { sesionesRestantes: number }>
  coacheesSinLogros: AlertaCoachee[]
  coacheesSinProximaSesion: AlertaCoachee[]
}

export interface AvancePorArea {
  area: string
  avancePromedio: number
  coacheesCount: number
}

export function getResumenNegocio(): Promise<ResumenNegocio> {
  return apiRequest<ResumenNegocio>('/negocio/resumen')
}

export function getAlertas(): Promise<Alertas> {
  return apiRequest<Alertas>('/negocio/alertas')
}

export function getAvancePorArea(): Promise<AvancePorArea[]> {
  return apiRequest<AvancePorArea[]>('/negocio/avance-por-area')
}

export type PeriodoComercial = 'mes' | 'semestre' | 'anio'

export interface ResumenComercial {
  periodo: PeriodoComercial
  ingresoDelPeriodo: number
  ingresoProyectado: number
  horasRealizadas: number
  solicitudesNuevas: number
  solicitudesAtendidas: number
  solicitudesPendientes: number
  procesosIniciados: number
  procesosCerrados: number
  procesosCerradosPorResultado: Record<ResultadoCiclo, number>
  reagendamientosSolicitados: number
  porCoachee: CoacheeCobro[]
}

export function getResumenComercial(periodo: PeriodoComercial): Promise<ResumenComercial> {
  return apiRequest<ResumenComercial>(`/negocio/comercial?periodo=${periodo}`)
}

export interface FacturacionCoachee {
  coacheeId: string
  nombre: string
  empresaNombre: string | null
  // Todas las del mes: realizadas + por realizar.
  sesionesAgendadas: number
  sesionesRealizadas: number
  montoRealizado: number
  montoPorRealizar: number
}

export interface FacturacionMensual {
  mes: string
  valorUf: number
  coachees: FacturacionCoachee[]
}

/** `mes` es "YYYY-MM". */
export function getFacturacionMensual(mes: string): Promise<FacturacionMensual> {
  return apiRequest<FacturacionMensual>(`/negocio/facturacion?mes=${mes}`)
}

export type EstadoSesionCalendario = 'realizada' | 'no_asistio' | 'confirmada' | 'por_confirmar'

export interface SesionCalendarioEmpresa {
  sesionId: string
  fechaHora: string
  coacheeId: string
  coacheeNombre: string
  estado: EstadoSesionCalendario
}

export interface CalendarizacionEmpresa {
  mes: string
  sesiones: SesionCalendarioEmpresa[]
  totales: Record<EstadoSesionCalendario, number> & { total: number }
}

/** Sesiones del mes de la empresa logueada (solo fecha, coachee y estado). `mes` es "YYYY-MM". */
export function getCalendarizacionEmpresa(mes: string): Promise<CalendarizacionEmpresa> {
  return apiRequest<CalendarizacionEmpresa>(`/negocio/empresa/calendarizacion?mes=${mes}`)
}

export interface MiInversion {
  periodo: PeriodoComercial
  horasRealizadas: number
  montoDelPeriodo: number
  montoProyectado: number
  tarifaPropia: number
}

/** Solo aplica a coachees independientes — null si el coachee pertenece a una empresa (ese
 * gasto es de la empresa, no algo que el coachee autogestione). No es un estado de pago: el
 * sistema no rastrea si un independiente "pagó", solo cuánto generó en el período. */
export function getMiInversion(periodo: PeriodoComercial): Promise<MiInversion | null> {
  return apiRequest<MiInversion | null>(`/negocio/mi-inversion?periodo=${periodo}`)
}

export interface ContribuyenteMes {
  nombre: string
  monto: number
}

export interface ProyeccionMes {
  mes: string
  etiqueta: string
  total: number
  /** Ingreso de empresas aún no marcadas como pagadas: no entra en `total`. */
  porConfirmar: number
  empresasSinPagar: ContribuyenteMes[]
  porEmpresa: ContribuyenteMes[]
  porCoachee: ContribuyenteMes[]
}

export function getProyeccionMensual(): Promise<ProyeccionMes[]> {
  return apiRequest<ProyeccionMes[]>('/negocio/proyeccion-mensual')
}

export interface CoacheeGastoBruto {
  coacheeId: string
  nombre: string
  empresaNombre: string | null
  horasRealizadas: number
  gastoBrutoDelPeriodo: number
  gastoBrutoProyectado: number
}

export interface ResumenFinanzasEmpresa {
  pagada: boolean
  horasContratadas: number | null
  horasConsumidas: number
  gastoDelPeriodo: number
  gastoProyectado: number
  gastoPendiente: number
  porCoachee: CoacheeGastoBruto[]
}

export interface ProyeccionMesEmpresa {
  mes: string
  etiqueta: string
  total: number
  porCoachee: ContribuyenteMes[]
}

export function getMiResumenFinanciero(): Promise<ResumenFinanzasEmpresa> {
  return apiRequest<ResumenFinanzasEmpresa>('/negocio/empresa/resumen')
}

export function getMiProyeccionFinanciera(): Promise<ProyeccionMesEmpresa[]> {
  return apiRequest<ProyeccionMesEmpresa[]>('/negocio/empresa/proyeccion')
}

export interface ResumenAcumuladoEmpresa {
  anio: number
  semestre: 1 | 2
  gastoEjecutadoSemestre: number
  gastoAgendadoSemestre: number
  gastoEjecutadoAnio: number
  gastoAgendadoAnio: number
}

export function getMiResumenAcumulado(): Promise<ResumenAcumuladoEmpresa> {
  return apiRequest<ResumenAcumuladoEmpresa>('/negocio/empresa/acumulado')
}

export interface ProcesoConRetorno {
  coacheeNombre: string
  cicloId: string
  fechaApertura: string
  fechaCierre: string
  costo: number
  resultado: ResultadoCiclo
  impactoNegocio: string | null
}

export interface RetornoInversionEmpresa {
  costoTotalProcesosCerrados: number
  costoPromedioPorProceso: number | null
  distribucionResultados: Record<ResultadoCiclo, number>
  procesos: ProcesoConRetorno[]
}

export function getMiRetornoInversion(): Promise<RetornoInversionEmpresa> {
  return apiRequest<RetornoInversionEmpresa>('/negocio/empresa/retorno')
}

export type EstadoCartera = 'sin_fecha' | 'vencido' | 'vence_este_mes' | 'vence_este_semestre' | 'vigente'

export interface UltimaGestionCartera {
  nota: string
  fecha: string
  proximoSeguimiento: string | null
}

export interface EmpresaCartera {
  empresaId: string
  nombre: string
  fechaFin: string | null
  pagada: boolean
  horasContratadas: number | null
  horasConsumidasEsteMes: number
  estado: EstadoCartera
  diasParaVencer: number | null
  ultimaGestion: UltimaGestionCartera | null
}

export interface IndependientePorVencer {
  coacheeId: string
  nombre: string
  sesionesRestantes: number
}

export interface ResumenCartera {
  empresas: EmpresaCartera[]
  independientesPorVencer: IndependientePorVencer[]
}

export function getCarteraEmpresas(): Promise<ResumenCartera> {
  return apiRequest<ResumenCartera>('/negocio/cartera')
}

export interface SesionSinConfirmar {
  sesionId: string
  coacheeId: string
  nombre: string
  fechaHora: string
}

export interface ContratoUrgente {
  empresaId: string
  nombre: string
  diasParaVencer: number | null
  ultimaGestion: UltimaGestionCartera | null
}

export interface PagoPendiente {
  empresaId: string
  nombre: string
  gastoDelPeriodo: number
}

export interface AtencionInmediata {
  sesionesSinConfirmar: SesionSinConfirmar[]
  contratosUrgentes: ContratoUrgente[]
  pagosPendientes: PagoPendiente[]
}

export function getAtencionInmediata(): Promise<AtencionInmediata> {
  return apiRequest<AtencionInmediata>('/negocio/atencion')
}

export interface ComparativoYCapacidad {
  ingresoMesActual: number
  ingresoMesAnterior: number
  variacionIngresoPct: number | null
  coachingsIniciadosMesActual: number
  coachingsIniciadosMesAnterior: number
  horasComprometidasSemana: number
  horasDisponiblesSemana: number
}

export function getComparativo(): Promise<ComparativoYCapacidad> {
  return apiRequest<ComparativoYCapacidad>('/negocio/comparativo')
}

export function enviarRecordatorioSesion(coacheeId: string): Promise<{ success: boolean }> {
  return apiRequest<{ success: boolean }>(`/negocio/coachees/${coacheeId}/recordatorio-sesion`, {
    method: 'POST',
  })
}

export function enviarRecordatorioLogro(coacheeId: string): Promise<{ success: boolean }> {
  return apiRequest<{ success: boolean }>(`/negocio/coachees/${coacheeId}/recordatorio-logro`, {
    method: 'POST',
  })
}

// Seguimiento de todo el equipo de la empresa en UNA llamada (antes eran 4-5 por persona).
// `incompleto` = alguna de las consultas de esa persona falló en el servidor: sus alertas no
// son confiables y el portal no debe afirmar que "está al día".
export interface SeguimientoPersona {
  coacheeId: string
  plan: PlanDesarrollo | null
  ciclos: Ciclo[]
  avance: number | null
  proximaSesion: Sesion | null
  retroalimentaciones: RetroalimentacionCierre[]
  incompleto: boolean
}

export function getSeguimientoEquipo(): Promise<SeguimientoPersona[]> {
  return apiRequest<SeguimientoPersona[]>('/negocio/empresa/seguimiento')
}
