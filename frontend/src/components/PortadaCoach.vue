<script setup lang="ts">
import { computed } from 'vue'
import { cuandoEsSesion } from '../lib/proximaSesion'
import PortadaShell from './PortadaShell.vue'

// Bienvenida del panorama del coach: saludo, lo próximo que tiene en la agenda y las acciones
// del día. Los montos de dinero NO van acá (el coach puede compartir pantalla con un cliente):
// viven en las tarjetas de más abajo.
const props = defineProps<{
  saludo: string
  proximaSesion: { fechaHora: string; linkVideollamada: string | null; coachee: string | null } | null
  sesionesSemana: number
  haySesionesSemana?: boolean
  coacheesPorAtender: number
  horasSemana: string
}>()
const emit = defineEmits<{ ver: [destino: 'agenda' | 'nueva' | 'atencion'] }>()

const cuando = computed(() => (props.proximaSesion ? cuandoEsSesion(props.proximaSesion.fechaHora) : null))
const fechaLarga = computed(() =>
  props.proximaSesion
    ? new Date(props.proximaSesion.fechaHora).toLocaleString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : '',
)
</script>

<template>
  <PortadaShell etiqueta="Resumen de tu día">
    <h1 class="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl lg:pr-80">
      {{ saludo }}
    </h1>

    <div
      v-if="proximaSesion"
      class="mt-4"
    >
      <p class="text-base text-white/80">
        Tu próxima sesión es
        <strong class="font-semibold text-[var(--color-amber)]">{{ cuando }}</strong>
        <template v-if="proximaSesion.coachee">
          con <strong class="font-semibold text-white">{{ proximaSesion.coachee }}</strong>
        </template>
      </p>
      <p class="mt-0.5 text-sm text-white/65 first-letter:uppercase">
        {{ fechaLarga }}
      </p>
    </div>
    <p
      v-else
      class="mt-4 text-base text-white/80"
    >
      {{ haySesionesSemana ? 'No te quedan más sesiones por delante esta semana.' : 'No tienes sesiones agendadas esta semana.' }}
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
        type="button"
        class="inline-flex items-center rounded-full border border-white/30 px-5 py-2 text-sm font-medium text-white transition hover:bg-white/10"
        @click="emit('ver', 'agenda')"
      >
        Ver mi agenda
      </button>
      <button
        type="button"
        class="inline-flex items-center rounded-full border border-white/30 px-5 py-2 text-sm font-medium text-white transition hover:bg-white/10"
        @click="emit('ver', 'nueva')"
      >
        Nueva sesión
      </button>
    </div>

    <!-- Buscador de coachees: esquina superior derecha en pantallas anchas; en móvil baja a
         continuación de los botones. -->
    <div
      v-if="$slots.buscador"
      class="mt-4 lg:absolute lg:right-0 lg:top-0 lg:mt-0 lg:w-72"
    >
      <slot name="buscador" />
    </div>

    <ul class="mt-6 grid max-w-xl grid-cols-3 gap-3 border-t border-white/15 pt-4 text-center">
      <li class="py-1">
        <span class="block text-xs text-white/65">Sesiones esta semana</span>
        <span class="cifra block text-2xl font-semibold">{{ sesionesSemana }}</span>
      </li>
      <li>
        <button
          type="button"
          class="w-full rounded-lg py-1 transition hover:bg-white/10"
          @click="emit('ver', 'atencion')"
        >
          <span class="block text-xs text-white/65">Coachees por atender</span>
          <span class="cifra block text-2xl font-semibold">{{ coacheesPorAtender }}</span>
        </button>
      </li>
      <li class="py-1">
        <span class="block text-xs text-white/65">Horas esta semana</span>
        <span class="cifra block text-2xl font-semibold">{{ horasSemana }}</span>
      </li>
    </ul>
  </PortadaShell>
</template>
