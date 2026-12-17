<script setup lang="ts">
import { computed } from 'vue'
import SectionCard from './SectionCard.vue'
import StatusToggle from './StatusToggle.vue'
import type { ParametroConfiguracion } from '../api/configuracion'

// Interruptores de los avisos automáticos a coachees (correo + campana). El administrador los
// enciende o apaga aquí, sin desplegar nada. Viven en la tabla de configuración
// (grupo AVISOS_AUTOMATICOS): `estado` es el interruptor y `valor` la descripción.
const props = defineProps<{ avisos: ParametroConfiguracion[]; guardando?: string | null }>()
const emit = defineEmits<{ cambiar: [aviso: ParametroConfiguracion] }>()

const NOMBRES: Record<string, string> = {
  recordatorio_sesion: 'Recordatorio de sesión',
  recordatorio_compromisos: 'Recordatorio de compromisos',
  resumen_semanal: 'Resumen semanal',
}

const filas = computed(() =>
  props.avisos.map((a) => {
    const [titulo, ...resto] = a.valor.split(': ')
    return { aviso: a, nombre: NOMBRES[a.clave] ?? titulo, detalle: resto.join(': ') || a.valor }
  }),
)
const algunoEncendido = computed(() => props.avisos.some((a) => a.estado))
</script>

<template>
  <SectionCard
    title="Avisos automáticos a los coachees"
    icon="configuracion"
  >
    <p class="mb-3 text-sm text-[var(--color-muted)]">
      Correos y avisos en la campana que la plataforma envía sola. Todos nacen apagados: un aviso
      solo le llega a un coachee cuando lo enciendes aquí.
    </p>
    <p
      v-if="algunoEncendido"
      class="mb-3 rounded-lg border border-[var(--color-amber)]/50 bg-[var(--color-amber)]/10 px-3 py-2 text-xs"
      role="status"
    >
      Hay avisos encendidos: los coachees los reciben automáticamente. Apágalos si necesitas pausarlos.
    </p>
    <ul class="divide-y divide-[var(--color-line)]/70">
      <li
        v-for="f in filas"
        :key="f.aviso.id"
        class="flex flex-wrap items-center justify-between gap-3 py-3"
      >
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium">
            {{ f.nombre }}
          </p>
          <p class="text-xs text-[var(--color-muted)]">
            {{ f.detalle }}
          </p>
        </div>
        <StatusToggle
          :active="f.aviso.estado"
          :disabled="guardando === f.aviso.id"
          :aria-label="`${f.nombre}: ${f.aviso.estado ? 'encendido' : 'apagado'}`"
          @toggle="emit('cambiar', f.aviso)"
        />
      </li>
    </ul>
  </SectionCard>
</template>
