<script setup lang="ts">
import { computed } from 'vue'
import type { Ciclo } from '../api/ciclos'
import type { PlanDesarrollo } from '../api/planesDesarrollo'
import EmptyState from './EmptyState.vue'
import NavIcon from './NavIcon.vue'

const props = withDefaults(
  defineProps<{
    ciclo: Ciclo | null
    plan: PlanDesarrollo | null
    // Cambia la voz del "siguiente paso" (el coach habla del coachee; el coachee, de sí mismo).
    audiencia?: 'coach' | 'coachee'
    // Con `navegable`, cada etapa es un botón que avisa a qué pestaña de la ficha ir.
    navegable?: boolean
  }>(),
  { audiencia: 'coach', navegable: false },
)
const emit = defineEmits<{ ir: [destino: 'plan' | 'sesiones' | 'ciclo'] }>()

type EstadoEtapa = 'done' | 'current' | 'pending'
type Destino = 'plan' | 'sesiones' | 'ciclo'
interface Etapa {
  label: string
  detalle?: string
  estado: EstadoEtapa
  destino: Destino
}

const estadoPlan = computed(() => props.plan?.estado ?? 'sin_enviar')

const etapas = computed<Etapa[]>(() => {
  const ciclo = props.ciclo
  if (!ciclo) return []
  // Un coachee nuevo puede no tener fila en planes_desarrollo todavía (nunca lo tocó) —
  // equivale a estado 'sin_enviar', no a "sin datos".
  const estado = estadoPlan.value

  const sesionesListas = ciclo.totalSesiones > 0 && ciclo.sesionesRealizadas >= ciclo.totalSesiones

  const done = [
    true,
    // Con cambios solicitados el coachee tiene que volver a enviarlo.
    estado !== 'sin_enviar' && estado !== 'cambios_solicitados',
    sesionesListas,
    !!ciclo.informeFinal?.trim(),
    !!ciclo.fechaCierre,
  ]
  const base: Array<Omit<Etapa, 'estado'>> = [
    { label: 'Ciclo abierto', destino: 'ciclo' },
    { label: estado === 'aprobado' ? 'Plan aprobado' : 'Plan enviado', destino: 'plan' },
    { label: 'Sesiones', detalle: `${ciclo.sesionesRealizadas} de ${ciclo.totalSesiones}`, destino: 'sesiones' },
    { label: 'Informe final', destino: 'ciclo' },
    { label: 'Cierre', destino: 'ciclo' },
  ]

  // Waterfall estricto: una etapa solo puede verse "done" si todas las anteriores
  // también lo están. Por ejemplo, el informe final se puede redactar como borrador
  // antes de que terminen las sesiones — eso no debe mostrarse como si el ciclo
  // hubiera saltado la etapa de sesiones.
  const primeraPendiente = done.findIndex((d) => !d)
  return base.map((e, i) => {
    if (primeraPendiente === -1 || i < primeraPendiente) return { ...e, estado: 'done' as const }
    if (i === primeraPendiente) return { ...e, estado: 'current' as const }
    return { ...e, estado: 'pending' as const }
  })
})

const completadas = computed(() => etapas.value.filter((e) => e.estado === 'done').length)
const porcentaje = computed(() =>
  etapas.value.length ? Math.round((completadas.value / etapas.value.length) * 100) : 0,
)

// Qué falta para avanzar: la etapa actual dicha en una frase, para no tener que deducirla.
const siguientePaso = computed<string | null>(() => {
  const ciclo = props.ciclo
  const actual = etapas.value.findIndex((e) => e.estado === 'current')
  if (!ciclo || actual === -1) return null
  const coach = props.audiencia === 'coach'
  const faltan = Math.max(0, ciclo.totalSesiones - ciclo.sesionesRealizadas)
  switch (actual) {
    case 1:
      if (estadoPlan.value === 'cambios_solicitados') {
        return coach
          ? 'El coachee debe ajustar su plan y volver a enviarlo (pediste cambios).'
          : 'Tu coach pidió cambios: ajusta tu plan y vuelve a enviarlo.'
      }
      return coach ? 'El coachee todavía no envía su plan de desarrollo.' : 'Envía tu plan de desarrollo a tu coach.'
    case 2:
      if (ciclo.totalSesiones === 0) return coach ? 'Define cuántas sesiones tiene este ciclo.' : 'Tu coach aún no define cuántas sesiones tendrá tu proceso.'
      return coach
        ? `Faltan ${faltan} ${faltan === 1 ? 'sesión' : 'sesiones'} para completar el ciclo.`
        : `Te ${faltan === 1 ? 'falta 1 sesión' : `faltan ${faltan} sesiones`} para completar tu proceso.`
    case 3:
      return coach ? 'Falta redactar el informe final del ciclo.' : 'Tu coach está preparando el informe final.'
    case 4:
      return coach ? 'Solo falta cerrar el ciclo.' : 'Solo falta que tu coach cierre el ciclo.'
    default:
      return null
  }
})

const circleClass: Record<EstadoEtapa, string> = {
  done: 'bg-[var(--color-sage)] text-white',
  current: 'bg-[var(--color-bronze)] text-white',
  pending: 'bg-[var(--color-parchment)] text-[var(--color-subtle)] border border-[var(--color-line)]',
}
const labelClass: Record<EstadoEtapa, string> = {
  done: 'text-[var(--color-sage)]',
  current: 'text-[var(--color-bronze)] font-semibold',
  pending: 'text-[var(--color-subtle)]',
}
</script>

<template>
  <EmptyState
    v-if="!ciclo"
    icon="objetivo"
    title="Aún no hay un ciclo abierto"
    description="Cuando tu coach abra un nuevo ciclo, acá vas a ver el avance etapa por etapa."
  />
  <div
    v-else
    class="rounded-2xl border border-[var(--color-line)] bg-white p-4"
  >
    <div class="mb-4 flex items-center gap-3">
      <p class="shrink-0 text-xs text-[var(--color-muted)]">
        {{ completadas }} de {{ etapas.length }} etapas completadas · {{ porcentaje }}%
      </p>
      <div
        class="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-parchment)]"
        role="progressbar"
        :aria-valuenow="porcentaje"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label="Avance del ciclo"
      >
        <div
          class="h-full rounded-full bg-[var(--color-sage)] transition-[width]"
          :style="{ width: `${porcentaje}%` }"
        />
      </div>
    </div>

    <ol class="flex w-full">
      <li
        v-for="(etapa, i) in etapas"
        :key="etapa.label"
        class="relative flex min-w-0 flex-1 flex-col items-center"
      >
        <!-- Conector hacia la etapa siguiente: sale del centro de este círculo y llega al del próximo. -->
        <span
          v-if="i < etapas.length - 1"
          class="absolute left-1/2 top-[18px] h-0.5 w-full"
          :class="etapa.estado === 'done' ? 'bg-[var(--color-sage)]' : 'bg-[var(--color-line)]'"
          aria-hidden="true"
        />
        <component
          :is="navegable ? 'button' : 'div'"
          :type="navegable ? 'button' : undefined"
          class="relative flex w-full flex-col items-center gap-1.5 rounded-xl px-1 pb-1 text-center"
          :class="navegable ? 'cursor-pointer hover:bg-[var(--color-parchment)]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-sage)]' : ''"
          :aria-current="etapa.estado === 'current' ? 'step' : undefined"
          @click="navegable && emit('ir', etapa.destino)"
        >
          <span class="relative flex h-9 w-9 shrink-0 items-center justify-center">
            <span
              v-if="etapa.estado === 'current'"
              class="absolute inset-0 animate-ping rounded-full bg-[var(--color-bronze)] opacity-40"
            />
            <span
              class="relative flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold"
              :class="circleClass[etapa.estado]"
            >
              <svg
                v-if="etapa.estado === 'done'"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
              ><path d="M5 13l4 4L19 7" /></svg>
              <template v-else>{{ i + 1 }}</template>
            </span>
          </span>
          <span
            class="text-xs leading-tight sm:text-sm"
            :class="labelClass[etapa.estado]"
          >{{ etapa.label }}</span>
          <span
            v-if="etapa.detalle"
            class="cifra text-xs text-[var(--color-muted)]"
          >{{ etapa.detalle }}</span>
        </component>
      </li>
    </ol>

    <p
      v-if="siguientePaso"
      class="mt-4 flex items-start gap-2 rounded-xl bg-[var(--color-bronze)]/10 px-3 py-2 text-sm text-[var(--color-ink)]"
    >
      <NavIcon
        name="flecha-derecha"
        :size="16"
        class="mt-0.5 shrink-0 text-[var(--color-bronze)]"
      />
      <span><strong class="font-semibold text-[var(--color-bronze)]">Siguiente paso:</strong> {{ siguientePaso }}</span>
    </p>
    <p
      v-else
      class="mt-4 flex items-center gap-2 rounded-xl bg-[var(--color-sage)]/10 px-3 py-2 text-sm text-[var(--color-sage)]"
    >
      <NavIcon
        name="check"
        :size="16"
        class="shrink-0"
      />
      Todas las etapas de este ciclo están completas.
    </p>
  </div>
</template>
