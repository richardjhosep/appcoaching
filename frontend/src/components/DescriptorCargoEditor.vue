<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import AppButton from './AppButton.vue'
import SkeletonBlock from './SkeletonBlock.vue'
import ErrorState from './ErrorState.vue'
import StatusBadge from './StatusBadge.vue'
import { useCarga } from '../lib/useCarga'
import { notifyError, notifySuccess } from '../lib/notify'
import { parsearTablaPegada } from '../lib/tablaPegada'
import { ApiError } from '../api/client'
import {
  getDescriptorDeCoachee,
  guardarDescriptorDeCoachee,
  type DescriptorVista,
  type ResponsabilidadVista,
} from '../api/descriptorCargo'

// Vista del coach: transcribe la ficha de cargo que entrega la empresa (a mano o pegando las
// celdas desde Excel) y ve cómo se autoevalúa el coachee en cada responsabilidad.
const props = defineProps<{ coacheeId: string }>()

interface Fila {
  id?: string
  accion: string
  resultadoEsperado: string
  tareas: string
  ultima: ResponsabilidadVista['ultima']
}

const form = reactive({ puesto: '', codigo: '', version: '', mision: '' })
const filas = ref<Fila[]>([])
const niveles = ref<Record<number, string>>({})
const guardando = ref(false)
const pegando = ref(false)
const textoPegado = ref('')

function cargarEnFormulario(d: DescriptorVista | null) {
  form.puesto = d?.puesto ?? ''
  form.codigo = d?.codigo ?? ''
  form.version = d?.version ?? ''
  form.mision = d?.mision ?? ''
  niveles.value = d?.niveles ?? {}
  filas.value = (d?.responsabilidades ?? []).map((r) => ({
    id: r.id,
    accion: r.accion,
    resultadoEsperado: r.resultadoEsperado,
    tareas: r.tareas,
    ultima: r.ultima,
  }))
}

const { loading, error, recargar } = useCarga(async () => {
  cargarEnFormulario(await getDescriptorDeCoachee(props.coacheeId))
})
onMounted(recargar)

function agregarFila() {
  filas.value.push({ accion: '', resultadoEsperado: '', tareas: '', ultima: null })
}
function quitarFila(i: number) {
  filas.value.splice(i, 1)
}
function mover(i: number, delta: number) {
  const j = i + delta
  if (j < 0 || j >= filas.value.length) return
  const [f] = filas.value.splice(i, 1)
  filas.value.splice(j, 0, f)
}

function importarPegado() {
  const nuevas = parsearTablaPegada(textoPegado.value)
  if (nuevas.length === 0) {
    void notifyError('No se reconoció la tabla', 'Copia las celdas desde Excel: Acción, Resultado esperado y Tareas, una responsabilidad por fila.')
    return
  }
  filas.value.push(
    ...nuevas.map((n) => ({
      accion: n.accion,
      resultadoEsperado: n.resultadoEsperado ?? '',
      tareas: n.tareas ?? '',
      ultima: null,
    })),
  )
  textoPegado.value = ''
  pegando.value = false
}

async function guardar() {
  const validas = filas.value.filter((f) => f.accion.trim().length >= 2)
  guardando.value = true
  try {
    const guardado = await guardarDescriptorDeCoachee(props.coacheeId, {
      puesto: form.puesto,
      codigo: form.codigo,
      version: form.version,
      mision: form.mision,
      responsabilidades: validas.map((f) => ({
        id: f.id,
        accion: f.accion,
        resultadoEsperado: f.resultadoEsperado,
        tareas: f.tareas,
      })),
    })
    cargarEnFormulario(guardado)
    await notifySuccess('Descriptor guardado', `${guardado.responsabilidades.length} responsabilidades registradas.`)
  } catch (err) {
    await notifyError('No se pudo guardar', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  } finally {
    guardando.value = false
  }
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
const campo = 'mt-1 w-full rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm'
</script>

<template>
  <section class="space-y-4">
    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <template v-else>
      <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
        <h2 class="mb-1 text-sm font-medium">
          Descriptor de cargo
        </h2>
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Transcribe la ficha de cargo que entregó la empresa. El coachee se autoevalúa de 1 a 5 en cada
          responsabilidad y tú ves su respuesta acá.
        </p>
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="block text-xs sm:col-span-2">
            Puesto
            <input
              v-model="form.puesto"
              type="text"
              :class="campo"
            >
          </label>
          <div class="grid grid-cols-2 gap-3">
            <label class="block text-xs">
              Código
              <input
                v-model="form.codigo"
                type="text"
                :class="campo"
              >
            </label>
            <label class="block text-xs">
              Versión
              <input
                v-model="form.version"
                type="text"
                :class="campo"
              >
            </label>
          </div>
        </div>
        <label class="mt-3 block text-xs">
          Misión del cargo
          <textarea
            v-model="form.mision"
            rows="3"
            :class="campo"
          />
        </label>
      </div>

      <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-medium">
            Responsabilidades ({{ filas.length }})
          </h2>
          <div class="flex gap-2">
            <AppButton
              variant="secondary"
              size="sm"
              @click="pegando = !pegando"
            >
              Pegar desde Excel
            </AppButton>
            <AppButton
              variant="secondary"
              size="sm"
              @click="agregarFila"
            >
              + Agregar fila
            </AppButton>
          </div>
        </div>

        <div
          v-if="pegando"
          class="mb-4 rounded-lg border border-dashed border-[var(--color-line)] p-3"
        >
          <p class="mb-2 text-xs text-[var(--color-muted)]">
            En Excel, selecciona las celdas con tres columnas —Acción (¿qué hace?), Resultado esperado
            (¿para qué?) y Tareas (¿cómo lo hace?)— cópialas y pégalas acá. Se agregan al final de la lista.
          </p>
          <textarea
            v-model="textoPegado"
            rows="5"
            aria-label="Tabla pegada desde Excel"
            :class="campo"
          />
          <div class="mt-2 flex justify-end gap-2">
            <AppButton
              variant="secondary"
              size="sm"
              @click="pegando = false"
            >
              Cancelar
            </AppButton>
            <AppButton
              size="sm"
              :disabled="!textoPegado.trim()"
              @click="importarPegado"
            >
              Agregar filas
            </AppButton>
          </div>
        </div>

        <p
          v-if="filas.length === 0"
          class="text-sm text-[var(--color-muted)]"
        >
          Todavía no hay responsabilidades. Agrégalas a mano o pega la tabla desde Excel.
        </p>
        <ol class="space-y-3">
          <li
            v-for="(f, i) in filas"
            :key="f.id ?? `nueva-${i}`"
            class="rounded-xl border border-[var(--color-line)]/70 p-3"
          >
            <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-semibold text-[var(--color-muted)]">Responsabilidad {{ i + 1 }}</span>
              <div class="flex items-center gap-1.5">
                <StatusBadge
                  v-if="f.ultima"
                  tone="sage"
                >
                  Autoevaluación: {{ f.ultima.nivel }}/5 · {{ niveles[f.ultima.nivel] }} ({{ fecha(f.ultima.fecha) }})
                </StatusBadge>
                <StatusBadge
                  v-else-if="f.id"
                  tone="neutral"
                >
                  Sin autoevaluar
                </StatusBadge>
                <button
                  type="button"
                  class="rounded border border-[var(--color-line)] px-2 text-xs disabled:opacity-40"
                  :disabled="i === 0"
                  :aria-label="`Subir responsabilidad ${i + 1}`"
                  @click="mover(i, -1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="rounded border border-[var(--color-line)] px-2 text-xs disabled:opacity-40"
                  :disabled="i === filas.length - 1"
                  :aria-label="`Bajar responsabilidad ${i + 1}`"
                  @click="mover(i, 1)"
                >
                  ↓
                </button>
                <button
                  type="button"
                  class="rounded border border-[var(--color-danger)]/40 px-2 text-xs text-[var(--color-danger)]"
                  :aria-label="`Quitar responsabilidad ${i + 1}`"
                  @click="quitarFila(i)"
                >
                  Quitar
                </button>
              </div>
            </div>
            <label class="block text-xs">
              Acción (¿qué hace?)
              <textarea
                v-model="f.accion"
                rows="2"
                :class="campo"
              />
            </label>
            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <label class="block text-xs">
                Resultado esperado (¿para qué?)
                <textarea
                  v-model="f.resultadoEsperado"
                  rows="3"
                  :class="campo"
                />
              </label>
              <label class="block text-xs">
                Tareas asociadas (¿cómo lo hace?)
                <textarea
                  v-model="f.tareas"
                  rows="3"
                  :class="campo"
                />
              </label>
            </div>
          </li>
        </ol>

        <div class="mt-4 flex justify-end">
          <AppButton
            :disabled="guardando"
            @click="guardar"
          >
            {{ guardando ? 'Guardando…' : 'Guardar descriptor' }}
          </AppButton>
        </div>
      </div>
    </template>
  </section>
</template>
