<script setup lang="ts">
import { computed } from 'vue'
import type { Ciclo } from '../api/ciclos'
import type { Sesion } from '../api/sesiones'

// Resumen para el coach arriba de la ficha: responde "¿cómo va esta persona y qué toca en la
// próxima sesión?" sin abrir pestañas. Se deriva de las sesiones y del ciclo ya cargados.
const props = defineProps<{ sesiones: Sesion[]; ciclo: Ciclo | null }>()
const emit = defineEmits<{ preparar: [] }>()

const ahora = () => Date.now()
const futuras = computed(() =>
  props.sesiones.filter((s) => new Date(s.fechaHora).getTime() > ahora()).sort((a, b) => a.fechaHora.localeCompare(b.fechaHora)),
)
const pasadas = computed(() =>
  props.sesiones.filter((s) => new Date(s.fechaHora).getTime() <= ahora()).sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
)
const proxima = computed(() => futuras.value[0] ?? null)
const ultima = computed(() => pasadas.value[0] ?? null)
const realizadas = computed(() => props.ciclo?.sesionesRealizadas ?? pasadas.value.filter((s) => s.asistio !== false).length)

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const fmtCorta = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })

// Qué dejó pendiente la última sesión: lo que el coachee quiere ver ahora, o los acuerdos.
const paraTrabajar = computed(() => ultima.value?.postSesion?.temasProximaSesion || ultima.value?.acuerdos || null)
</script>

<template>
  <section
    class="grid gap-3 sm:grid-cols-3"
    aria-label="Resumen del proceso"
  >
    <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
      <p class="text-xs text-[var(--color-muted)]">
        Próxima sesión
      </p>
      <p
        v-if="proxima"
        class="mt-1 text-sm font-semibold first-letter:uppercase"
      >
        {{ fmt(proxima.fechaHora) }}
      </p>
      <p
        v-else
        class="mt-1 text-sm text-[var(--color-muted)]"
      >
        Sin sesión agendada.
      </p>
      <button
        type="button"
        class="mt-2 rounded-full bg-[var(--color-primary)] px-3 py-1 text-xs font-medium text-[var(--color-on-primary)] hover:opacity-90"
        @click="emit('preparar')"
      >
        {{ proxima ? 'Preparar sesión' : 'Agendar en Sesiones' }}
      </button>
    </div>

    <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
      <p class="text-xs text-[var(--color-muted)]">
        Avance del ciclo
      </p>
      <p class="mt-1 text-sm">
        <span class="cifra text-2xl font-semibold">{{ realizadas }}</span>
        <span
          v-if="ciclo"
          class="text-[var(--color-muted)]"
        > de {{ ciclo.totalSesiones }} sesiones</span>
        <span
          v-else
          class="text-[var(--color-muted)]"
        > sesiones realizadas</span>
      </p>
      <div
        v-if="ciclo && ciclo.totalSesiones > 0"
        class="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-parchment)]"
        role="progressbar"
        :aria-valuenow="realizadas"
        :aria-valuemax="ciclo.totalSesiones"
      >
        <div
          class="h-full rounded-full bg-[var(--color-sage)]"
          :style="{ width: `${Math.min(100, (realizadas / ciclo.totalSesiones) * 100)}%` }"
        />
      </div>
    </div>

    <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
      <p class="text-xs text-[var(--color-muted)]">
        Para retomar{{ ultima ? ` (sesión del ${fmtCorta(ultima.fechaHora)})` : '' }}
      </p>
      <p
        v-if="paraTrabajar"
        class="mt-1 line-clamp-3 text-sm"
      >
        {{ paraTrabajar }}
      </p>
      <p
        v-else
        class="mt-1 text-sm text-[var(--color-muted)]"
      >
        {{ ultima ? 'La última sesión no dejó temas ni acuerdos registrados.' : 'Aún no hay sesiones realizadas.' }}
      </p>
    </div>
  </section>
</template>
