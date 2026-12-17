<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import AppButton from '../AppButton.vue'
import SkeletonBlock from '../SkeletonBlock.vue'
import ErrorState from '../ErrorState.vue'
import EmptyState from '../EmptyState.vue'
import { useCarga } from '../../lib/useCarga'
import { notifyError, notifySuccess } from '../../lib/notify'
import { ApiError } from '../../api/client'
import {
  autoevaluarResponsabilidad,
  getMiDescriptor,
  type DescriptorVista,
} from '../../api/descriptorCargo'

// El coachee se autoevalúa de 1 a 5 en cada responsabilidad de su cargo. Cada vez que guarda se
// agrega un registro nuevo (no se pisa el anterior), así queda su evolución.
const descriptor = ref<DescriptorVista | null>(null)
const { loading, error, recargar } = useCarga(async () => {
  descriptor.value = await getMiDescriptor()
})
onMounted(recargar)

interface Borrador {
  nivel: number | null
  comentario: string
  guardando: boolean
}
const borradores = reactive<Record<string, Borrador>>({})
const borrador = (id: string): Borrador => (borradores[id] ??= { nivel: null, comentario: '', guardando: false })

async function guardar(id: string) {
  const b = borrador(id)
  if (b.nivel === null) return
  b.guardando = true
  try {
    descriptor.value = await autoevaluarResponsabilidad(id, { nivel: b.nivel, comentario: b.comentario })
    b.nivel = null
    b.comentario = ''
    await notifySuccess('Autoevaluación guardada', 'Quedó registrada con la fecha de hoy.')
  } catch (err) {
    await notifyError('No se pudo guardar', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  } finally {
    b.guardando = false
  }
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })
</script>

<template>
  <div>
    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <EmptyState
      v-else-if="!descriptor || descriptor.responsabilidades.length === 0"
      icon="planes"
      title="Tu coach todavía no cargó tu descriptor de cargo"
      description="Cuando lo cargue, vas a poder autoevaluarte en cada responsabilidad de tu puesto."
    />
    <template v-else>
      <div class="mb-4 rounded-2xl border border-[var(--color-line)] bg-white p-4">
        <h2 class="text-sm font-medium">
          {{ descriptor.puesto ?? 'Mi cargo' }}
        </h2>
        <p
          v-if="descriptor.codigo || descriptor.version"
          class="text-xs text-[var(--color-muted)]"
        >
          {{ descriptor.codigo }}<template v-if="descriptor.version">
            · versión {{ descriptor.version }}
          </template>
        </p>
        <p
          v-if="descriptor.mision"
          class="mt-2 whitespace-pre-line text-sm"
        >
          <strong>Misión:</strong> {{ descriptor.mision }}
        </p>
        <p class="mt-3 text-xs text-[var(--color-muted)]">
          Evalúa con honestidad cómo vas hoy en cada responsabilidad. Es tuyo: sirve para ver tu evolución
          y para conversarlo con tu coach.
        </p>
      </div>

      <ol class="space-y-4">
        <li
          v-for="r in descriptor.responsabilidades"
          :key="r.id"
          class="rounded-2xl border border-[var(--color-line)] bg-white"
        >
          <!-- Acordeón: cada responsabilidad cabe en una línea; se abre solo la que aún no se evaluó. -->
          <details
            class="group p-4"
            :open="!r.ultima"
          >
            <summary class="flex cursor-pointer list-none items-center justify-between gap-3">
              <h3 class="text-sm font-medium">
                {{ r.orden }}. {{ r.accion }}
              </h3>
              <span
                class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="r.ultima ? 'bg-[var(--color-sage)]/15 text-[var(--color-sage)]' : 'bg-[var(--color-bronze)]/15 text-[var(--color-bronze)]'"
              >
                {{ r.ultima ? `${r.ultima.nivel}/5` : 'Sin evaluar' }}
              </span>
            </summary>
            <p
              v-if="r.resultadoEsperado"
              class="mt-1 text-sm text-[var(--color-muted)]"
            >
              <strong>Para qué:</strong> {{ r.resultadoEsperado }}
            </p>
            <details
              v-if="r.tareas"
              class="mt-2 text-sm"
            >
              <summary class="cursor-pointer text-xs font-medium text-[var(--color-primary)]">
                Ver tareas asociadas
              </summary>
              <p class="mt-1 whitespace-pre-line">
                {{ r.tareas }}
              </p>
            </details>

            <fieldset class="mt-3">
              <legend class="mb-1.5 text-xs font-medium">
                ¿Cómo vas hoy?
              </legend>
              <div class="flex flex-wrap gap-1.5">
                <label
                  v-for="n in [1, 2, 3, 4, 5]"
                  :key="n"
                  class="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs"
                  :class="borrador(r.id).nivel === n
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 font-medium'
                    : r.ultima?.nivel === n
                      ? 'border-dashed border-[var(--color-bronze)]'
                      : 'border-[var(--color-line)]'"
                >
                  <input
                    v-model="borrador(r.id).nivel"
                    type="radio"
                    class="sr-only"
                    :name="`nivel-${r.id}`"
                    :value="n"
                  >
                  {{ n }} · {{ descriptor.niveles[n] }}
                  <span
                    v-if="r.ultima?.nivel === n && borrador(r.id).nivel !== n"
                    class="text-[var(--color-bronze)]"
                  >(última)</span>
                </label>
              </div>
            </fieldset>
            <label
              v-if="borrador(r.id).nivel !== null"
              class="mt-2 block text-xs"
            >
              Comentario (opcional)
              <input
                v-model="borrador(r.id).comentario"
                type="text"
                maxlength="300"
                placeholder="Un ejemplo o hecho que respalde tu evaluación"
                class="mt-1 w-full rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm"
              >
            </label>
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p
                v-if="r.ultima"
                class="text-xs text-[var(--color-muted)]"
              >
                Última: <strong>{{ r.ultima.nivel }}/5</strong> el {{ fecha(r.ultima.fecha) }}<template v-if="r.historial.length > 1">
                  · {{ r.historial.length }} registros
                </template>
              </p>
              <span v-else />
              <AppButton
                size="sm"
                :disabled="borrador(r.id).nivel === null || borrador(r.id).guardando"
                @click="guardar(r.id)"
              >
                {{ borrador(r.id).guardando ? 'Guardando…' : 'Guardar autoevaluación' }}
              </AppButton>
            </div>
          </details>
        </li>
      </ol>
    </template>
  </div>
</template>
