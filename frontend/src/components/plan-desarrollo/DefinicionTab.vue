<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  updateOwnPlan,
  enviarPlan,
  addObjetivo,
  updateObjetivo,
  removeObjetivo,
  getOwnPlan,
  type PlanDesarrollo,
} from '../../api/planesDesarrollo'
import type { Competencia } from '../../api/competencias'
import {
  addAutoevaluacion,
  getMisAutoevaluaciones,
  type AutoevaluacionCompetencia,
} from '../../api/seguimiento'
import { ApiError } from '../../api/client'
import { notifyError, notifySuccess } from '../../lib/notify'
import SectionCard from '../SectionCard.vue'

const props = defineProps<{
  plan: PlanDesarrollo
  competencias: Competencia[]
}>()
const emit = defineEmits<{ updated: [PlanDesarrollo] }>()

const form = reactive({
  competenciaId: props.plan.competenciaId ?? '',
  nivelActual: props.plan.nivelActual,
  nivelObjetivo: props.plan.nivelObjetivo,
  plazo: props.plan.plazo ?? '',
  descripcionEstadoActual: props.plan.descripcionEstadoActual ?? '',
  objetivoGeneral: props.plan.objetivoGeneral ?? '',
})

// Nota: sin `watch(() => props.plan, ...)` a propósito. Este componente se
// desmonta/remonta al cambiar de sub-pestaña (v-if en el padre), así que ya
// arranca con los datos frescos del plan. Si en cambio se re-sincronizara en
// cada actualización del prop, cualquier acción que dispare un refetch del
// plan completo (como agregar un objetivo) borraría en silencio los campos
// de definición que el coachee todavía no había guardado.

const saving = ref(false)
const enviando = ref(false)
const error = ref<string | null>(null)
const serverErrors = ref<Record<string, string>>({})
const nuevoObjetivo = ref('')

const competenciaSeleccionada = computed(() =>
  props.competencias.find((c) => c.id === form.competenciaId) ?? null,
)
function nivelInfo(nivel: number | null) {
  if (!competenciaSeleccionada.value || nivel == null) return null
  return competenciaSeleccionada.value.niveles.find((n) => n.nivel === nivel) ?? null
}

const autoevaluaciones = ref<AutoevaluacionCompetencia[]>([])
const autoevaluacionesDeLaCompetencia = computed(() =>
  autoevaluaciones.value.filter((a) => a.competenciaId === form.competenciaId),
)
const nivelAutoeval = ref<number | null>(null)
const ejemploAutoeval = ref('')
const guardandoAutoeval = ref(false)

// Una vez elegida la competencia del plan solo se muestra esa; el listado completo vuelve a
// abrirse únicamente si el coachee pide cambiarla.
const cambiandoCompetencia = ref(false)
const mostrarSelectorCompetencia = computed(
  () => !form.competenciaId || cambiandoCompetencia.value,
)

onMounted(async () => {
  autoevaluaciones.value = await getMisAutoevaluaciones()
})

async function guardarAutoevaluacion() {
  if (!form.competenciaId || !nivelAutoeval.value || !ejemploAutoeval.value.trim()) return
  guardandoAutoeval.value = true
  try {
    const creada = await addAutoevaluacion(
      form.competenciaId,
      nivelAutoeval.value,
      ejemploAutoeval.value.trim(),
    )
    autoevaluaciones.value = [creada, ...autoevaluaciones.value]
    ejemploAutoeval.value = ''
    await notifySuccess('Autoevaluación guardada')
  } catch (err) {
    await notifyError(
      'No se pudo guardar la autoevaluación',
      err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.',
    )
  } finally {
    guardandoAutoeval.value = false
  }
}

async function refetch() {
  emit('updated', await getOwnPlan())
}

async function guardar() {
  saving.value = true
  error.value = null
  serverErrors.value = {}
  try {
    const updated = await updateOwnPlan({
      competenciaId: form.competenciaId || undefined,
      nivelActual: props.plan.trabajarNiveles ? (form.nivelActual ?? undefined) : undefined,
      nivelObjetivo: props.plan.trabajarNiveles ? (form.nivelObjetivo ?? undefined) : undefined,
      plazo: form.plazo || undefined,
      descripcionEstadoActual: form.descripcionEstadoActual || undefined,
      objetivoGeneral: form.objetivoGeneral || undefined,
    })
    emit('updated', updated)
    await notifySuccess('Definición guardada')
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo guardar.'
    serverErrors.value = err instanceof ApiError ? (err.fieldErrors ?? {}) : {}
    await notifyError('No se pudo guardar la definición', error.value)
  } finally {
    saving.value = false
  }
}

async function agregarObjetivo() {
  if (!nuevoObjetivo.value.trim()) return
  try {
    await addObjetivo(nuevoObjetivo.value.trim())
    nuevoObjetivo.value = ''
    await refetch()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo agregar el objetivo.'
  }
}

async function editarObjetivo(id: string, descripcion: string) {
  try {
    await updateObjetivo(id, descripcion)
    await refetch()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo editar el objetivo.'
  }
}

async function borrarObjetivo(id: string) {
  try {
    await removeObjetivo(id)
    await refetch()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo eliminar el objetivo.'
  }
}

const etiquetaEnvio = computed(() =>
  props.plan.estado === 'aprobado' ? 'Enviar cambios a mi coach'
    : props.plan.estado === 'pendiente_aprobacion' ? 'Reenviar plan a mi coach'
      : 'Enviar plan a mi coach',
)

async function enviar() {
  enviando.value = true
  error.value = null
  try {
    const updated = await enviarPlan()
    emit('updated', updated)
    await notifySuccess('Plan enviado', 'Tu coach ya puede verlo.')
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo enviar el plan.'
    await notifyError('No se pudo enviar el plan', error.value)
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <p
      v-if="error"
      class="text-sm text-[var(--color-danger)]"
    >
      {{ error }}
    </p>

    <div class="divide-y divide-[var(--color-line)] overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white">
      <SectionCard
        plano
        title="Definición"
        icon="objetivo"
      >
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="text-sm sm:col-span-2">
            Objetivo general del proceso
            <textarea
              v-model="form.objetivoGeneral"
              rows="3"
              class="mt-1 w-full rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm disabled:bg-[var(--color-parchment)]/50"
            />
          </label>

          <div
            v-if="!mostrarSelectorCompetencia && competenciaSeleccionada"
            class="text-sm sm:col-span-2"
          >
            Competencia que trabajas
            <div class="mt-1 flex flex-wrap items-center gap-3">
              <span class="rounded-full bg-[var(--color-sage)]/15 px-3 py-1 text-sm font-medium text-[var(--color-sage)]">
                {{ competenciaSeleccionada.nombre }}
              </span>
              <button
                type="button"
                class="text-xs text-[var(--color-saltup-ink)] hover:underline"
                @click="cambiandoCompetencia = true"
              >
                Cambiar
              </button>
            </div>
          </div>

          <label
            v-else
            class="text-sm sm:col-span-2"
          >
            Competencia asociada al objetivo
            <select
              v-model="form.competenciaId"
              class="mt-1 w-full rounded-lg border px-3 py-2 text-sm disabled:bg-[var(--color-parchment)]/50"
              :class="serverErrors.competenciaId ? 'border-[var(--color-danger)]' : 'border-[var(--color-line)]'"
            >
              <option
                value=""
                disabled
              >Elige una competencia</option>
              <option
                v-for="c in competencias"
                :key="c.id"
                :value="c.id"
              >{{ c.nombre }}</option>
            </select>
            <span
              v-if="serverErrors.competenciaId"
              class="mt-1 block text-xs text-[var(--color-danger)]"
            >{{ serverErrors.competenciaId }}</span>
          </label>

          <label
            v-if="plan.trabajarNiveles"
            class="text-sm"
          >
            Nivel actual (libre edición)
            <input
              v-model.number="form.nivelActual"
              type="number"
              min="1"
              class="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              :class="serverErrors.nivelActual ? 'border-[var(--color-danger)]' : 'border-[var(--color-line)]'"
            >
            <span
              v-if="serverErrors.nivelActual"
              class="mt-1 block text-xs text-[var(--color-danger)]"
            >{{ serverErrors.nivelActual }}</span>
          </label>

          <label
            v-if="plan.trabajarNiveles"
            class="text-sm"
          >
            Nivel objetivo
            <input
              v-model.number="form.nivelObjetivo"
              type="number"
              min="1"
              class="mt-1 w-full rounded-lg border px-3 py-2 text-sm disabled:bg-[var(--color-parchment)]/50"
              :class="serverErrors.nivelObjetivo ? 'border-[var(--color-danger)]' : 'border-[var(--color-line)]'"
            >
            <span
              v-if="serverErrors.nivelObjetivo"
              class="mt-1 block text-xs text-[var(--color-danger)]"
            >{{ serverErrors.nivelObjetivo }}</span>
            <span
              v-if="nivelInfo(form.nivelObjetivo)"
              class="mt-1 block text-xs text-[var(--color-muted)]"
            >{{ nivelInfo(form.nivelObjetivo)!.descripcion }}</span>
          </label>

          <label class="text-sm sm:col-span-2">
            {{ plan.trabajarNiveles ? 'Plazo a lograr el nuevo nivel (libre edición)' : 'Plazo (libre edición)' }}
            <input
              v-model="form.plazo"
              type="text"
              placeholder="ej. 3 meses"
              class="mt-1 w-full rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm"
            >
          </label>

          <label class="text-sm sm:col-span-2">
            Descripción del estado actual (libre edición)
            <textarea
              v-model="form.descripcionEstadoActual"
              rows="3"
              class="mt-1 w-full rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm"
            />
          </label>

          <button
            class="w-fit rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm text-[var(--color-on-primary)] disabled:opacity-60 sm:col-span-2"
            :disabled="saving"
            @click="guardar"
          >
            {{ saving ? 'Guardando…' : 'Guardar definición' }}
          </button>
        </div>
      </SectionCard>

      <SectionCard
        plano
        title="Objetivos específicos"
        icon="lista"
      >
        <ul class="mb-3 space-y-2">
          <li
            v-for="o in [...plan.objetivos].sort((a, b) => a.orden - b.orden)"
            :key="o.id"
            class="flex items-center gap-2 text-sm"
          >
            <span class="cifra text-[var(--color-muted)]">{{ o.orden }}.</span>
            <input
              :value="o.descripcion"
              class="flex-1 rounded-lg border border-[var(--color-line)] px-2 py-1 text-sm disabled:bg-[var(--color-parchment)]/50"
              @change="editarObjetivo(o.id, ($event.target as HTMLInputElement).value)"
            >
            <button
              class="text-xs text-[var(--color-bronze)] hover:underline"
              @click="borrarObjetivo(o.id)"
            >
              Quitar
            </button>
          </li>
        </ul>
        <div
          class="flex gap-2"
        >
          <input
            v-model="nuevoObjetivo"
            type="text"
            placeholder="Nuevo objetivo específico"
            class="flex-1 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm"
            @keyup.enter="agregarObjetivo"
          >
          <button
            class="rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm hover:bg-[var(--color-parchment)]/50"
            @click="agregarObjetivo"
          >
            Agregar
          </button>
        </div>
      </SectionCard>

      <SectionCard
        v-if="competenciaSeleccionada && plan.trabajarNiveles"
        plano
        title="Autoevaluación de competencia"
        icon="objetivo"
      >
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Compara los niveles de "{{ competenciaSeleccionada.nombre }}" y elige el que más te
          identifica hoy. Esta autoevaluación no certifica un avance de nivel: la evaluación formal
          corresponde a tu empresa.
        </p>

        <ul
          v-if="autoevaluacionesDeLaCompetencia.length"
          class="mb-4 space-y-2 text-sm"
        >
          <li
            v-for="a in autoevaluacionesDeLaCompetencia"
            :key="a.id"
            class="rounded-lg border border-[var(--color-line)] p-2"
          >
            <p class="text-xs text-[var(--color-muted)]">
              {{ new Date(a.createdAt).toLocaleDateString('es-CL') }} — Nivel {{ a.nivel }}
            </p>
            <p>{{ a.ejemplo }}</p>
          </li>
        </ul>

        <div
          role="radiogroup"
          :aria-label="`Niveles de ${competenciaSeleccionada.nombre}`"
          class="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          <button
            v-for="n in competenciaSeleccionada.niveles"
            :key="n.nivel"
            type="button"
            role="radio"
            :aria-checked="nivelAutoeval === n.nivel"
            class="rounded-xl border p-3 text-left text-xs transition-colors"
            :class="nivelAutoeval === n.nivel
              ? 'border-[var(--color-sage)] bg-[var(--color-sage)]/10'
              : 'border-[var(--color-line)] hover:bg-[var(--color-parchment)]/50'"
            @click="nivelAutoeval = n.nivel"
          >
            <span class="block text-sm font-semibold">Nivel {{ n.nivel }}</span>
            <span
              v-if="n.descripcion"
              class="mt-1 block text-[var(--color-ink)]/80"
            >{{ n.descripcion }}</span>
            <ul
              v-if="n.comportamientos?.length"
              class="mt-1.5 list-disc space-y-1 pl-4 text-[var(--color-ink)]/70"
            >
              <li
                v-for="(c, i) in n.comportamientos"
                :key="i"
              >
                {{ c }}
              </li>
            </ul>
          </button>
        </div>

        <label class="mb-2 block text-sm">
          Evidencia — ¿qué hechos concretos muestran que estás en ese nivel?
          <textarea
            v-model="ejemploAutoeval"
            rows="3"
            class="mt-1 w-full rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm"
          />
        </label>
        <button
          class="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm hover:bg-[var(--color-parchment)]/50 disabled:opacity-60"
          :disabled="guardandoAutoeval || !nivelAutoeval || !ejemploAutoeval.trim()"
          @click="guardarAutoevaluacion"
        >
          {{ guardandoAutoeval ? 'Guardando…' : 'Guardar autoevaluación' }}
        </button>
      </SectionCard>
    </div>

    <p
      v-if="plan.estado === 'aprobado'"
      class="mb-2 text-sm text-[var(--color-sage)]"
    >
      Tu coach aprobó este plan. Si lo cambias, puedes volver a enviárselo.
    </p>
    <p
      v-else-if="plan.estado === 'pendiente_aprobacion'"
      class="mb-2 text-sm text-[var(--color-muted)]"
    >
      Tu coach está revisando tu plan.
    </p>
    <button
      class="rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60"
      :class="plan.estado === 'aprobado' || plan.estado === 'pendiente_aprobacion'
        ? 'border border-[var(--color-line)] hover:bg-[var(--color-parchment)]/50'
        : 'bg-[var(--color-sage)] text-white'"
      :disabled="enviando"
      @click="enviar"
    >
      {{ enviando ? 'Enviando…' : etiquetaEnvio }}
    </button>
  </div>
</template>
