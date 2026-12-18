<script setup lang="ts">
import { computed } from 'vue'
import { cuandoEsSesion } from '../lib/proximaSesion'

// Cabecera de la portada del coachee: saludo, lo más importante ("tu próxima sesión") y una
// sola acción principal. Los datos secundarios van como cifras al pie, sin competir con ella.
const props = defineProps<{
  saludo: string
  proximaSesion: { fechaHora: string; linkVideollamada: string | null } | null
  tareasPendientes: number
  flashcardsParaHoy: number
  sesionesRealizadas: number
}>()
const emit = defineEmits<{ ver: [destino: 'sesiones' | 'solicitar' | 'tareas' | 'flashcards'] }>()

const cuando = computed(() => (props.proximaSesion ? cuandoEsSesion(props.proximaSesion.fechaHora) : null))
const fechaLarga = computed(() =>
  props.proximaSesion
    ? new Date(props.proximaSesion.fechaHora).toLocaleString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : '',
)
</script>

<template>
  <section
    class="entrada relative overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--color-forest)] to-[#1d5a41] p-6 text-white shadow-[var(--shadow-card)] sm:p-8"
    aria-label="Resumen de tu proceso"
  >
    <!-- Anillo de marca como marca de agua: da identidad sin competir con el texto. -->
    <svg
      class="pointer-events-none absolute -right-10 -top-10 h-56 w-56 opacity-[0.12]"
      viewBox="0 0 100 100"
      fill="none"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path
        d="M 45.6 91.8 A 42 42 0 0 1 45.6 8.2"
        stroke="#fff"
        stroke-width="5"
      />
      <path
        d="M 54.4 8.2 A 42 42 0 0 1 54.4 91.8"
        stroke="var(--color-amber)"
        stroke-width="5"
      />
    </svg>

    <div class="relative">
      <h1 class="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl lg:pr-64">
        {{ saludo }}
      </h1>

      <div
        v-if="proximaSesion"
        class="mt-4"
      >
        <p class="text-base text-white/80">
          Tu próxima sesión es
          <strong class="font-semibold text-[var(--color-amber)]">{{ cuando }}</strong>
        </p>
        <p class="mt-0.5 text-sm first-letter:uppercase text-white/65">
          {{ fechaLarga }}
        </p>
      </div>
      <p
        v-else
        class="mt-4 text-base text-white/80"
      >
        Aún no tienes una sesión agendada. Elige una hora entre las que tu coach dejó disponibles.
      </p>

      <div class="mt-5 flex flex-wrap gap-2">
        <a
          v-if="proximaSesion?.linkVideollamada"
          :href="proximaSesion.linkVideollamada"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center rounded-full bg-[var(--color-amber)] px-5 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:brightness-105 active:scale-[0.98]"
        >
          Ir a la videollamada
        </a>
        <button
          v-else-if="!proximaSesion"
          type="button"
          class="inline-flex items-center rounded-full bg-[var(--color-amber)] px-5 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:brightness-105 active:scale-[0.98]"
          @click="emit('ver', 'solicitar')"
        >
          Pedir una sesión
        </button>
        <button
          type="button"
          class="inline-flex items-center rounded-full border border-white/30 px-5 py-2 text-sm font-medium text-white transition hover:bg-white/10"
          @click="emit('ver', 'sesiones')"
        >
          Ver mis sesiones
        </button>
        <button
          v-if="proximaSesion"
          type="button"
          class="inline-flex items-center rounded-full border border-white/30 px-5 py-2 text-sm font-medium text-white transition hover:bg-white/10"
          @click="emit('ver', 'solicitar')"
        >
          Solicitar otra sesión
        </button>
      </div>

      <!-- Tu coach: esquina superior derecha en pantallas anchas; en móvil baja a continuación de los botones. -->
      <div
        v-if="$slots.coach"
        class="mt-4 lg:absolute lg:right-0 lg:top-0 lg:mt-0"
      >
        <slot name="coach" />
      </div>

      <div class="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-white/15 pt-4">
        <ul class="grid w-full grid-cols-3 gap-3 text-center sm:max-w-md">
          <li>
            <button
              type="button"
              class="w-full rounded-lg py-1 transition hover:bg-white/10"
              @click="emit('ver', 'tareas')"
            >
              <span class="block text-xs text-white/65">Tareas pendientes</span>
              <span class="cifra block text-2xl font-semibold">{{ tareasPendientes }}</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              class="w-full rounded-lg py-1 transition hover:bg-white/10"
              @click="emit('ver', 'flashcards')"
            >
              <span class="block text-xs text-white/65">Flashcards de hoy</span>
              <span class="cifra block text-2xl font-semibold">{{ flashcardsParaHoy }}</span>
            </button>
          </li>
          <li class="py-1">
            <span class="block text-xs text-white/65">Sesiones hechas</span>
            <span class="cifra block text-2xl font-semibold">{{ sesionesRealizadas }}</span>
          </li>
        </ul>
        <div
          v-if="$slots.extra"
          class="shrink-0"
        >
          <slot name="extra" />
        </div>
      </div>
    </div>
  </section>
</template>
