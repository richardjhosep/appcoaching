<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import AppShell from '../../components/AppShell.vue'
import AppButton from '../../components/AppButton.vue'
import ErrorState from '../../components/ErrorState.vue'
import SectionCard from '../../components/SectionCard.vue'
import EmptyState from '../../components/EmptyState.vue'
import SkeletonBlock from '../../components/SkeletonBlock.vue'
import CoachSaludo from '../../components/CoachSaludo.vue'
import ProgresoCamino from '../../components/ProgresoCamino.vue'
import PortadaHero from '../../components/PortadaHero.vue'
import HitosCoachee from '../../components/HitosCoachee.vue'
import MisCompromisosCard from '../../components/MisCompromisosCard.vue'
import BienvenidaCoachee from '../../components/BienvenidaCoachee.vue'
import CheckinSemanal from '../../components/CheckinSemanal.vue'
import { getMisCompromisos, type Compromiso } from '../../api/compromisos'
import { hitosCoachee, type FuentesHitos } from '../../lib/hitos'
import { getMisSesiones } from '../../api/sesiones'
import { getMisRecursos, listMisAprendizajes } from '../../api/recursos'
import { listQuizzesDisponibles } from '../../api/quiz'
import { listFlashcardsDisponibles } from '../../api/flashcards'
import { listMapasDisponibles } from '../../api/mapas'
import { listEjerciciosDisponibles } from '../../api/ejercicios'
import { listTestsEstiloDisponibles } from '../../api/testEstilo'
import { getMisEntradasDiario, getMiLineaProgreso, type PuntoProgreso } from '../../api/seguimiento'
import { getOwnPlan } from '../../api/planesDesarrollo'
import { getMyCoachee, type Coachee } from '../../api/coachees'
import { resumenAprendizaje, type ResumenAprendizaje, type TipoTarea } from '../../lib/miAprendizaje'
import { primerosPasos, type PrimerPaso } from '../../lib/primerosPasos'
import { useCarga } from '../../lib/useCarga'
import NavIcon from '../../components/NavIcon.vue'

const router = useRouter()
const auth = useAuthStore()
const resumen = ref<ResumenAprendizaje | null>(null)
const puntos = ref<PuntoProgreso[]>([])
const coachee = ref<Coachee | null>(null)
const pasos = ref<PrimerPaso[]>([])
const baseHitos = ref<Omit<FuentesHitos, 'compromisosCumplidos'> | null>(null)
const compromisosAbiertos = ref<Compromiso[]>([])
const compromisosCumplidos = ref(0)
const hitos = computed(() =>
  baseHitos.value ? hitosCoachee({ ...baseHitos.value, compromisosCumplidos: compromisosCumplidos.value }) : [],
)
const sesionesRealizadas = ref(0)

function alCumplirCompromiso() {
  compromisosCumplidos.value += 1
}

const CLAVE_PASOS_DESCARTADOS = 'coachee-primeros-pasos-descartados'
const CLAVE_BIENVENIDA = 'coachee-bienvenida-vista'
const bienvenidaVista = ref(true)
try {
  bienvenidaVista.value = localStorage.getItem(CLAVE_BIENVENIDA) === '1'
} catch {
  // Sin localStorage no podemos recordarla: mejor no mostrarla nunca que en cada visita.
}
// Solo en el primer ingreso real: sin sesiones realizadas y con el checklist de inicio aún pendiente.
const mostrarBienvenida = computed(
  () => !bienvenidaVista.value && !auth.enVerComo && sesionesRealizadas.value === 0 && mostrarPasos.value,
)
function cerrarBienvenida() {
  bienvenidaVista.value = true
  try {
    localStorage.setItem(CLAVE_BIENVENIDA, '1')
  } catch {
    // ignorar
  }
}
function irDesdeBienvenida(destino: 'perfil' | 'plan' | 'sesiones') {
  cerrarBienvenida()
  ir(destino === 'perfil' ? 'coachee-perfil' : destino === 'plan' ? 'coachee-plan' : 'coachee-sesiones')
}
const pasosDescartados = ref(false)
try {
  pasosDescartados.value = localStorage.getItem(CLAVE_PASOS_DESCARTADOS) === '1'
} catch {
  // Sin acceso a localStorage (modo privado, etc.): el checklist simplemente no se recuerda.
}

function descartarPasos() {
  pasosDescartados.value = true
  try {
    localStorage.setItem(CLAVE_PASOS_DESCARTADOS, '1')
  } catch {
    // ignorar
  }
}

const pasosPendientes = computed(() => pasos.value.filter((p) => !p.hecho))
const mostrarPasos = computed(() => !pasosDescartados.value && pasosPendientes.value.length > 0)
// Saludo según la hora, con el primer nombre del coachee (si aún no carga, solo el saludo).
const saludo = computed(() => {
  const h = new Date().getHours()
  const base = h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
  const nombre = coachee.value?.nombre?.trim().split(/\s+/)[0]
  return nombre ? `${base}, ${nombre}` : base
})
const consentimientoPendiente = computed(() => coachee.value !== null && !coachee.value.consentimientoInformado)

const { loading, error, fallos, recargar, tolerar } = useCarga(async () => {
  // El plan y las sesiones son críticos (sin ellos el resumen sería engañoso): si fallan, se
  // muestra el error con "Reintentar". El resto se tolera y se avisa si faltó algo.
  const [plan, sesiones, recursos, aprendizajes, quizzes, flashcards, mapas, ejercicios, testEstilo, diario, p, co, compromisos] =
    await Promise.all([
      getOwnPlan(),
      getMisSesiones(),
      tolerar(getMisRecursos()),
      tolerar(listMisAprendizajes()),
      tolerar(listQuizzesDisponibles()),
      tolerar(listFlashcardsDisponibles()),
      tolerar(listMapasDisponibles()),
      tolerar(listEjerciciosDisponibles()),
      tolerar(listTestsEstiloDisponibles()),
      tolerar(getMisEntradasDiario()),
      tolerar(getMiLineaProgreso()),
      tolerar(getMyCoachee()),
      tolerar(getMisCompromisos()),
    ])
  resumen.value = resumenAprendizaje({
    sesiones,
    recursos: recursos ?? [],
    aprendizajes: aprendizajes ?? [],
    quizzes: quizzes ?? [],
    flashcards: flashcards ?? [],
    mapas: mapas ?? [],
    ejercicios: ejercicios ?? [],
    testEstilo: testEstilo ?? [],
    diario: diario ?? [],
    planEstado: plan.estado,
    actividades: plan.actividades,
  })
  puntos.value = p ?? []
  coachee.value = co ?? null
  const ahora = Date.now()
  sesionesRealizadas.value = sesiones.filter(
    (x) => new Date(x.fechaHora).getTime() < ahora && x.asistio !== false,
  ).length
  baseHitos.value = {
    sesionesRealizadas: sesionesRealizadas.value,
    planEstado: plan.estado,
    apuntes: (aprendizajes ?? []).length + (diario ?? []).length,
    quizzesRespondidos: (quizzes ?? []).filter((q) => q.mejorPuntaje !== null).length,
  }
  compromisosAbiertos.value = compromisos?.abiertos ?? []
  compromisosCumplidos.value = compromisos?.cumplidos ?? 0
  pasos.value = primerosPasos({ coachee: coachee.value, plan, totalSesiones: sesiones.length })
})

onMounted(recargar)

function ir(name: string, query?: Record<string, string>) {
  router.push({ name, query })
}

const tabDeTarea: Partial<Record<TipoTarea, string>> = {
  quiz: 'quiz',
  ejercicios: 'ejercicios',
  'test-estilo': 'test-estilo',
}

function irATarea(tipo: TipoTarea) {
  if (tipo === 'actividad') return ir('coachee-plan')
  if (tipo === 'recurso') return ir('coachee-aprender', { tab: 'biblioteca' })
  return ir('coachee-aprender', { tab: tabDeTarea[tipo]! })
}

function alVerDesdePortada(destino: 'sesiones' | 'solicitar' | 'tareas' | 'flashcards') {
  if (destino === 'sesiones') return ir('coachee-sesiones')
  if (destino === 'solicitar') return ir('coachee-sesiones', { tab: 'solicitar' })
  if (destino === 'flashcards') return ir('coachee-aprender', { tab: 'flashcards' })
  document.getElementById('tareas-pendientes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const accesos = computed(() => {
  const r = resumen.value
  if (!r) return []
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
  const conPendiente = (pend: number, texto: string, total: string) =>
    pend > 0 ? { estado: texto, alerta: true } : { estado: `Al día · ${total}`, alerta: false }
  return [
    { tab: 'biblioteca', titulo: 'Biblioteca', icon: 'biblioteca', ...conPendiente(r.recursos.sinApuntes, `${r.recursos.sinApuntes} sin apuntes`, plural(r.recursos.total, 'recurso', 'recursos')) },
    { tab: 'quiz', titulo: 'Quiz', icon: 'quiz', ...conPendiente(r.quizzes.sinResponder, `${r.quizzes.sinResponder} sin responder`, plural(r.quizzes.total, 'disponible', 'disponibles')) },
    { tab: 'flashcards', titulo: 'Flashcards', icon: 'flashcards', ...conPendiente(r.flashcards.paraHoy, `${r.flashcards.paraHoy} para repasar hoy`, plural(r.flashcards.total, 'tarjeta', 'tarjetas')) },
    { tab: 'mapas', titulo: 'Mapas mentales', icon: 'mapa', estado: plural(r.mapas.total, 'disponible', 'disponibles'), alerta: false },
    { tab: 'ejercicios', titulo: 'Ejercicios', icon: 'ejercicios', ...conPendiente(r.ejercicios.sinEntregar, `${r.ejercicios.sinEntregar} sin entregar`, plural(r.ejercicios.total, 'disponible', 'disponibles')) },
    { tab: 'test-estilo', titulo: 'Test de Estilo', icon: 'estilo', ...conPendiente(r.testEstilo.sinResponder, `${r.testEstilo.sinResponder} sin responder`, plural(r.testEstilo.total, 'disponible', 'disponibles')) },
  ]
})

function formatFecha(fecha: string): string {
  return new Date(fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
}
</script>

<template>
  <AppShell>
    <BienvenidaCoachee
      v-if="mostrarBienvenida"
      :nombre="coachee?.nombre?.trim().split(/\s+/)[0]"
      @cerrar="cerrarBienvenida"
      @ir="irDesdeBienvenida"
    />

    <SkeletonBlock v-if="loading" />

    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />

    <template v-else>
      <PortadaHero
        class="mb-4"
        :saludo="saludo"
        :proxima-sesion="resumen!.proximaSesion"
        :tareas-pendientes="resumen!.tareasPendientes.length"
        :flashcards-para-hoy="resumen!.flashcards.paraHoy"
        :sesiones-realizadas="sesionesRealizadas"
        @ver="alVerDesdePortada"
      >
        <template #coach>
          <CoachSaludo oscuro />
        </template>
        <template #extra>
          <RouterLink
            to="/coachee/resumen"
            class="inline-flex rounded-full border border-white/30 px-3 py-1.5 text-xs text-white/90 transition hover:bg-white/10"
          >
            Imprimir resumen
          </RouterLink>
        </template>
      </PortadaHero>

      <div class="mb-4 grid items-start gap-4 lg:grid-cols-2">
        <MisCompromisosCard
          :abiertos="compromisosAbiertos"
          :cumplidos="compromisosCumplidos"
          @cumplido="alCumplirCompromiso"
        />
        <CheckinSemanal />
      </div>

      <p
        v-if="fallos > 0"
        role="status"
        class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-bronze)]/40 bg-[var(--color-bronze)]/10 p-3 text-sm text-[var(--color-bronze)]"
      >
        No pudimos cargar parte de tu información, así que algunos datos pueden aparecer incompletos.
        <AppButton
          variant="secondary"
          size="sm"
          @click="recargar"
        >
          Reintentar
        </AppButton>
      </p>

      <!-- Con el checklist de "Primeros pasos" visible, el consentimiento y el plan ya aparecen
           como pasos: estos avisos solo se muestran cuando el checklist está oculto o completo. -->
      <p
        v-if="consentimientoPendiente && !mostrarPasos"
        class="mb-4 rounded-lg border border-[var(--color-bronze)]/40 bg-[var(--color-bronze)]/10 p-3 text-sm text-[var(--color-bronze)]"
      >
        Tu consentimiento informado está pendiente.
        <RouterLink
          :to="{ name: 'coachee-cuenta' }"
          class="font-medium underline"
        >
          Ver en Mi cuenta
        </RouterLink>
      </p>


      <EmptyState
        v-if="resumen!.vacio"
        icon="dashboard"
        title="Todavía no hay nada que mostrar acá"
        description="Cuando tu coach comparta recursos, quizzes o flashcards, vas a ver acá de un vistazo qué tienes pendiente."
      />

      <div
        v-else
        class="space-y-4"
      >
        <p
          v-if="resumen!.planPendienteDeAccion && !mostrarPasos"
          class="rounded-lg border border-[var(--color-bronze)]/40 bg-[var(--color-bronze)]/10 p-3 text-sm text-[var(--color-bronze)]"
        >
          Todavía no has enviado tu plan de desarrollo.
          <button
            class="font-medium underline"
            @click="ir('coachee-plan')"
          >
            Ir al plan
          </button>
        </p>

        <SectionCard
          title="Mi salto de crecimiento"
          icon="progreso"
        >
          <ProgresoCamino
            :puntos="puntos"
            compacto
          />
          <AppButton
            class="mt-3"
            variant="secondary"
            size="sm"
            @click="ir('coachee-progreso')"
          >
            Ver progreso completo
          </AppButton>
        </SectionCard>

        <SectionCard
          title="Tus logros"
          icon="trofeo"
        >
          <HitosCoachee :hitos="hitos" />
        </SectionCard>

        <p
          v-if="resumen!.tareasPendientes.length === 0"
          id="tareas-pendientes"
          class="px-1 text-sm text-[var(--color-sage)]"
        >
          <NavIcon
            name="check"
            :size="14"
            class="inline-block align-[-0.15em]"
            aria-hidden="true"
          /> Nada pendiente por ahora.
        </p>
        <SectionCard
          v-else
          id="tareas-pendientes"
          title="Tareas pendientes"
          icon="lista"
        >
          <ul class="space-y-1.5 text-sm">
            <li
              v-for="tarea in resumen!.tareasPendientes"
              :key="`${tarea.tipo}-${tarea.id}`"
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-line)]/60 px-3 py-2"
            >
              <span>
                {{ tarea.titulo }}
                <span :class="tarea.urgente ? 'text-[var(--color-danger)]' : 'text-[var(--color-muted)]'">
                  — {{ tarea.detalle }}
                </span>
              </span>
              <AppButton
                variant="secondary"
                size="sm"
                @click="irATarea(tarea.tipo)"
              >
                Ver
              </AppButton>
            </li>
          </ul>
        </SectionCard>

        <!-- Accesos a Aprender: fichas compactas y clicables, en vez de una tarjeta con botón por herramienta. -->
        <div class="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
          <button
            v-for="a in accesos"
            :key="a.tab"
            type="button"
            :aria-label="`Ir a ${a.titulo}`"
            class="flex items-center gap-2 rounded-2xl border border-[var(--color-line)] bg-white p-2.5 text-left sm:gap-3 sm:p-3 transition hover:bg-[var(--color-parchment)]/50"
            @click="ir('coachee-aprender', { tab: a.tab })"
          >
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-parchment)] text-[var(--color-bronze)]">
              <NavIcon
                :name="a.icon"
                :size="18"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0">
              <span class="block text-sm font-semibold leading-tight sm:truncate">{{ a.titulo }}</span>
              <span
                class="block text-xs font-medium leading-tight sm:truncate"
                :class="a.alerta ? 'text-[var(--color-bronze)]' : 'text-[var(--color-sage)]'"
              >{{ a.estado }}</span>
            </span>
          </button>
        </div>

        <div>
          <SectionCard
            title="Apuntes recientes"
            icon="diario"
          >
            <EmptyState
              v-if="resumen!.apuntesRecientes.length === 0"
              icon="diario"
              title="Sin apuntes todavía"
              description="Tus reflexiones del diario y las notas que escribas en Biblioteca aparecen acá."
            />
            <ul
              v-else
              class="grid gap-2 lg:grid-cols-2"
            >
              <!-- Color por origen: bronce = diario propio, verde = nota de lectura de la Biblioteca. -->
              <li
                v-for="(apunte, i) in resumen!.apuntesRecientes"
                :key="i"
                class="flex gap-3 rounded-xl border-l-4 p-3"
                :class="apunte.origenLabel
                  ? 'border-[var(--color-sage)] bg-[var(--color-sage)]/10'
                  : 'border-[var(--color-bronze)] bg-[var(--color-bronze)]/10'"
              >
                <span
                  class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white"
                  :class="apunte.origenLabel ? 'text-[var(--color-sage)]' : 'text-[var(--color-bronze)]'"
                >
                  <NavIcon
                    :name="apunte.origenLabel ? 'biblioteca' : 'diario'"
                    :size="16"
                    aria-hidden="true"
                  />
                </span>
                <div class="min-w-0">
                  <p class="line-clamp-2 whitespace-pre-line text-sm text-[var(--color-ink)]/85">
                    {{ apunte.contenido }}
                  </p>
                  <p class="mt-1 truncate text-xs text-[var(--color-muted)]">
                    <span
                      class="font-medium"
                      :class="apunte.origenLabel ? 'text-[var(--color-sage)]' : 'text-[var(--color-bronze)]'"
                    >{{ apunte.origenLabel || 'Diario' }}</span>
                    · {{ formatFecha(apunte.fecha) }}
                  </p>
                </div>
              </li>
            </ul>
          </SectionCard>
        </div>
      </div>

      <SectionCard
        v-if="mostrarPasos"
        class="mt-4"
        title="Primeros pasos"
        icon="lista"
      >
        <p class="mb-2 text-xs text-[var(--color-muted)]">
          {{ pasos.filter((p) => p.hecho).length }} de {{ pasos.length }} pasos completados
        </p>
        <ul class="space-y-1.5 text-sm">
          <li
            v-for="paso in pasos.filter((p) => !p.hecho)"
            :key="paso.id"
            class="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-line)]/60 px-3 py-2"
          >
            <span
              class="min-w-0 flex-1"
              :class="paso.hecho ? 'text-[var(--color-muted)] line-through' : ''"
            >
              <NavIcon
                :name="paso.hecho ? 'check' : 'circulo'"
                :size="14"
                aria-hidden="true"
                class="mr-1 inline-block align-[-0.15em]"
              />
              {{ paso.titulo }}
              <span
                v-if="!paso.hecho"
                class="block text-xs text-[var(--color-muted)]"
              >{{ paso.detalle }}</span>
            </span>
            <AppButton
              v-if="!paso.hecho"
              class="shrink-0"
              variant="secondary"
              size="sm"
              @click="ir(paso.ruta)"
            >
              Ir
            </AppButton>
          </li>
        </ul>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <RouterLink
            :to="{ name: 'guia-coachee' }"
            class="text-xs text-[var(--color-saltup-ink)] hover:underline"
          >
            Ver la guía de la plataforma
          </RouterLink>
          <AppButton
            variant="ghost"
            size="sm"
            @click="descartarPasos"
          >
            Ocultar esta lista
          </AppButton>
        </div>
      </SectionCard>
    </template>
  </AppShell>
</template>
