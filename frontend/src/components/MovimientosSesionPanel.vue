<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { getMovimientosSesion, type MovimientoSesion } from '../api/sesiones'
import { useCarga } from '../lib/useCarga'
import StatusBadge from './StatusBadge.vue'
import ErrorState from './ErrorState.vue'

// Bitácora de reagendamientos y cancelaciones — solo la ve el coach. Con `mes` ("YYYY-MM") se
// compara el período; con `coacheeId` se acota a una persona.
const props = defineProps<{ mes?: string; coacheeId?: string; titulo?: string }>()

const movimientos = ref<MovimientoSesion[]>([])
const { loading, error, recargar } = useCarga(async () => {
  movimientos.value = await getMovimientosSesion(props.mes, props.coacheeId)
})
onMounted(recargar)
watch(() => [props.mes, props.coacheeId], recargar)

const resumen = computed(() => ({
  reagendadas: movimientos.value.filter((m) => m.tipo === 'reagendada').length,
  canceladas: movimientos.value.filter((m) => m.tipo === 'cancelada').length,
}))

// Cuántos cambios tuvo cada persona en el período: lo que sirve para detectar quién reagenda mucho.
const porCoachee = computed(() => {
  const cuenta = new Map<string, number>()
  for (const m of movimientos.value) cuenta.set(m.coacheeNombre, (cuenta.get(m.coacheeNombre) ?? 0) + 1)
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1])
})

const fecha = (iso: string) => new Date(iso).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })
</script>

<template>
  <section class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
    <h2 class="mb-1 text-sm font-medium">
      {{ titulo ?? 'Reagendamientos y cancelaciones' }}
    </h2>
    <p class="mb-3 text-xs text-[var(--color-muted)]">
      Bitácora de cambios de fecha. Solo la ves tú.
    </p>
    <p
      v-if="loading"
      class="text-sm text-[var(--color-muted)]"
    >
      Cargando…
    </p>
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <p
      v-else-if="movimientos.length === 0"
      class="text-sm text-[var(--color-muted)]"
    >
      Sin cambios de fecha en este período.
    </p>
    <template v-else>
      <p class="mb-2 text-sm">
        <strong>{{ resumen.reagendadas }}</strong> reagendada{{ resumen.reagendadas === 1 ? '' : 's' }} ·
        <strong>{{ resumen.canceladas }}</strong> cancelada{{ resumen.canceladas === 1 ? '' : 's' }}
        <span
          v-if="!coacheeId && porCoachee.length > 1"
          class="text-[var(--color-muted)]"
        >
          — {{ porCoachee.map(([n, c]) => `${n}: ${c}`).join(', ') }}
        </span>
      </p>
      <ul class="space-y-1.5 text-sm">
        <li
          v-for="m in movimientos"
          :key="m.id"
          class="rounded-lg border border-[var(--color-line)]/60 px-3 py-2"
        >
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge :tone="m.tipo === 'cancelada' ? 'danger' : 'bronze'">
              {{ m.tipo === 'cancelada' ? 'Cancelada' : 'Reagendada' }}
            </StatusBadge>
            <span
              v-if="!coacheeId"
              class="font-medium"
            >{{ m.coacheeNombre }}</span>
            <span>
              {{ fecha(m.fechaAnterior) }}<template v-if="m.fechaNueva"> → {{ fecha(m.fechaNueva) }}</template>
            </span>
            <StatusBadge tone="neutral">
              {{ m.origen === 'coachee' ? 'A pedido del coachee' : 'Por el coach' }}
            </StatusBadge>
          </div>
          <p
            v-if="m.motivo"
            class="mt-1 text-xs text-[var(--color-muted)]"
          >
            Motivo: {{ m.motivo }}
          </p>
          <p class="mt-0.5 text-xs text-[var(--color-muted)]">
            Registrado el {{ fecha(m.createdAt) }}
          </p>
        </li>
      </ul>
    </template>
  </section>
</template>
