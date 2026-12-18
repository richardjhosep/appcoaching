<script setup lang="ts">
import { computed } from 'vue'
import type { KpisEmpresa } from '../api/satisfaccion'
import { cuandoEsSesion } from '../lib/proximaSesion'
import PortadaShell from './PortadaShell.vue'

// Bienvenida del Resumen de empresa: dice cómo va el proceso con una frase y las cifras que sí
// tienen dato. Un indicador sin dato ("—") no se muestra: abrir con vacíos no aporta valor.
const props = defineProps<{
  saludo: string
  kpis: KpisEmpresa
  proximaSesion: string | null
  conAlerta: number
}>()

const cuando = computed(() => (props.proximaSesion ? cuandoEsSesion(props.proximaSesion) : null))
const fechaLarga = computed(() =>
  props.proximaSesion
    ? new Date(props.proximaSesion).toLocaleString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : '',
)
const cifras = computed(() => {
  const k = props.kpis
  const lista: Array<{ label: string; valor: string }> = [
    { label: 'Procesos en curso', valor: String(k.procesosEnCurso) },
    { label: 'Procesos terminados', valor: String(k.procesosTerminados) },
  ]
  if (k.tasaAsistencia !== null) lista.push({ label: 'Asistencia', valor: `${k.tasaAsistencia}%` })
  if (k.satisfaccionPromedio !== null) lista.push({ label: 'Satisfacción', valor: `${k.satisfaccionPromedio}/5` })
  return lista
})
</script>

<template>
  <PortadaShell etiqueta="Resumen de tu empresa">
    <h1 class="font-[family-name:var(--font-display)] text-3xl font-medium sm:text-4xl">
      {{ saludo }}
    </h1>
    <p
      v-if="proximaSesion"
      class="mt-3 text-base text-white/80"
    >
      La próxima sesión de tu equipo es
      <strong class="font-semibold text-[var(--color-amber)]">{{ cuando }}</strong>.
      <span class="mt-0.5 block text-sm text-white/65 first-letter:uppercase">{{ fechaLarga }}</span>
    </p>
    <p
      v-else
      class="mt-3 text-base text-white/80"
    >
      {{ kpis.procesosEnCurso > 0 ? 'Tu equipo está en proceso de coaching.' : 'Aquí verás el avance de tu equipo cuando comience un proceso.' }}
    </p>
    <p
      v-if="conAlerta > 0"
      class="mt-1 text-sm text-white/65"
    >
      {{ conAlerta }} {{ conAlerta === 1 ? 'persona necesita' : 'personas necesitan' }} tu atención más abajo.
    </p>
    <div class="mt-4 flex flex-wrap gap-2">
      <RouterLink
        to="/empresa/coachees"
        class="inline-flex items-center rounded-full bg-[var(--color-amber)] px-5 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:brightness-105 active:scale-[0.98]"
      >
        Ver a mi equipo
      </RouterLink>
      <RouterLink
        to="/empresa/informe"
        class="inline-flex items-center rounded-full border border-white/30 px-5 py-2 text-sm font-medium text-white transition hover:bg-white/10"
      >
        Informe ejecutivo
      </RouterLink>
    </div>
    <ul class="mt-5 grid max-w-2xl grid-cols-2 gap-3 border-t border-white/15 pt-4 text-center sm:grid-cols-4">
      <li
        v-for="c in cifras"
        :key="c.label"
      >
        <span class="block text-xs text-white/65">{{ c.label }}</span>
        <span class="cifra block text-2xl font-semibold">{{ c.valor }}</span>
      </li>
    </ul>
  </PortadaShell>
</template>
