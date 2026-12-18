<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AppShell from '../../components/AppShell.vue'
import SectionCard from '../../components/SectionCard.vue'
import EmptyState from '../../components/EmptyState.vue'
import AppModal from '../../components/AppModal.vue'
import SkeletonBlock from '../../components/SkeletonBlock.vue'
import ErrorState from '../../components/ErrorState.vue'
import Pagination from '../../components/Pagination.vue'
import AppButton from '../../components/AppButton.vue'
import FormField from '../../components/FormField.vue'
import { useCarga } from '../../lib/useCarga'
import {
  createCompetenciaEmpresa,
  deleteCompetenciaEmpresa,
  listMisCompetenciasEmpresa,
  updateCompetenciaEmpresa,
  type Competencia,
  type NivelCompetencia,
} from '../../api/competencias'
import { ApiError } from '../../api/client'
import { confirmDialog, notifyError, notifySuccess } from '../../lib/notify'

const competencias = ref<Competencia[]>([])
const buscar = ref('')
const PAGE_SIZE = 8
const page = ref(1)
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const visibles = computed(() => {
  const q = sinTildes(buscar.value.trim())
  return q ? competencias.value.filter((c) => sinTildes(`${c.nombre} ${c.definicion}`).includes(q)) : competencias.value
})
const paginadas = computed(() => visibles.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
// Al buscar, o si tras borrar queda una página vacía, se vuelve a una página válida.
watch(buscar, () => { page.value = 1 })
watch(() => visibles.value.length, (n) => {
  const ultima = Math.max(1, Math.ceil(n / PAGE_SIZE))
  if (page.value > ultima) page.value = ultima
})

const { loading, error: errorCarga, recargar } = useCarga(async () => {
  competencias.value = await listMisCompetenciasEmpresa()
})

onMounted(recargar)

// --- Modal de crear/editar ---
const modalAbierto = ref(false)
const editando = ref<Competencia | null>(null)
const form = reactive<{ nombre: string; definicion: string; niveles: NivelCompetencia[] }>({
  nombre: '',
  definicion: '',
  niveles: [],
})
const guardando = ref(false)
const error = ref<string | null>(null)

// La plantilla real de Ferronor siempre trae 4 niveles — se arranca con esa forma para no
// obligar a agregarlos uno por uno, pero quedan libres de agregar/quitar.
function nivelesPorDefecto(): NivelCompetencia[] {
  return [1, 2, 3, 4].map((nivel) => ({ nivel, descripcion: '' }))
}

function abrirCrear() {
  editando.value = null
  form.nombre = ''
  form.definicion = ''
  form.niveles = nivelesPorDefecto()
  error.value = null
  modalAbierto.value = true
}

function abrirEditar(competencia: Competencia) {
  editando.value = competencia
  form.nombre = competencia.nombre
  form.definicion = competencia.definicion
  form.niveles = competencia.niveles.map((n) => ({ ...n }))
  error.value = null
  modalAbierto.value = true
}

function agregarNivel() {
  const siguiente = form.niveles.length
    ? Math.max(...form.niveles.map((n) => n.nivel)) + 1
    : 1
  form.niveles.push({ nivel: siguiente, descripcion: '' })
}

function quitarNivel(index: number) {
  form.niveles.splice(index, 1)
}

async function guardar() {
  if (!form.nombre.trim() || !form.definicion.trim()) return
  if (form.niveles.length === 0 || form.niveles.some((n) => !n.descripcion.trim())) {
    error.value = 'Cada nivel necesita su descripción.'
    return
  }
  guardando.value = true
  error.value = null
  const input = {
    nombre: form.nombre.trim(),
    definicion: form.definicion.trim(),
    niveles: form.niveles,
  }
  try {
    if (editando.value) {
      const actualizada = await updateCompetenciaEmpresa(editando.value.id, input)
      const idx = competencias.value.findIndex((c) => c.id === actualizada.id)
      if (idx !== -1) competencias.value[idx] = actualizada
    } else {
      competencias.value = [...competencias.value, await createCompetenciaEmpresa(input)]
    }
    modalAbierto.value = false
    await notifySuccess(editando.value ? 'Competencia actualizada' : 'Competencia creada')
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo guardar la competencia.'
  } finally {
    guardando.value = false
  }
}

async function eliminar(competencia: Competencia) {
  const confirmado = await confirmDialog({
    title: '¿Eliminar esta competencia?',
    text: `Se eliminará «${competencia.nombre}» de forma definitiva.`,
    confirmText: 'Eliminar',
    danger: true,
  })
  if (!confirmado) return
  try {
    await deleteCompetenciaEmpresa(competencia.id)
    competencias.value = competencias.value.filter((c) => c.id !== competencia.id)
    await notifySuccess('Competencia eliminada')
  } catch (err) {
    await notifyError(
      'No se pudo eliminar',
      err instanceof ApiError ? err.message : undefined,
    )
  }
}
</script>

<template>
  <AppShell>
    <h1 class="mb-1 font-[family-name:var(--font-heading)] text-xl font-semibold">
      Competencias
    </h1>
    <p class="mb-4 text-sm text-[var(--color-muted)]">
      Define las competencias propias de tu empresa — tu coach las va a ver y elegir cuál le
      corresponde desarrollar a cada coachee.
    </p>

    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="errorCarga"
      :description="errorCarga"
      @retry="recargar"
    />
    <SectionCard v-else>
      <div class="mb-4 flex items-center justify-between">
        <p class="text-sm font-medium">
          {{ competencias.length }} competencia{{ competencias.length === 1 ? '' : 's' }}
        </p>
        <AppButton
          size="sm"
          @click="abrirCrear"
        >
          + Nueva competencia
        </AppButton>
      </div>

      <EmptyState
        v-if="competencias.length === 0"
        icon="objetivo"
        title="Todavía no has cargado ninguna competencia"
        description="Crea la primera para que tu coach pueda asignarla a tus coachees."
      />
      <template v-else>
        <input
          v-if="competencias.length > 5"
          v-model="buscar"
          type="search"
          placeholder="Buscar una competencia…"
          aria-label="Buscar una competencia"
          class="field-input mb-3 w-full sm:w-80"
        >
        <p
          v-if="visibles.length === 0"
          class="text-sm text-[var(--color-muted)]"
        >
          Sin coincidencias para "{{ buscar }}".
        </p>
        <ul class="divide-y divide-[var(--color-line)] rounded-xl border border-[var(--color-line)]">
          <li
            v-for="c in paginadas"
            :key="c.id"
          >
            <details class="group">
              <summary class="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 hover:bg-[var(--color-parchment)]/50 [&::-webkit-details-marker]:hidden">
                <div class="min-w-0">
                  <p class="font-[family-name:var(--font-heading)] text-sm font-semibold">
                    {{ c.nombre }}
                  </p>
                  <p class="mt-0.5 line-clamp-1 text-sm text-[var(--color-muted)] group-open:line-clamp-none">
                    {{ c.definicion }}
                  </p>
                </div>
                <span class="mt-0.5 shrink-0 text-xs text-[var(--color-muted)]">
                  <span class="group-open:hidden">{{ c.niveles.length }} niveles</span>
                  <span class="hidden group-open:inline">Ocultar</span>
                </span>
              </summary>
              <div class="px-4 pb-4">
                <ul class="space-y-1.5 border-t border-[var(--color-line)] pt-3 text-xs">
                  <li
                    v-for="n in [...c.niveles].sort((a, b) => a.nivel - b.nivel)"
                    :key="n.nivel"
                    class="flex gap-2"
                  >
                    <span class="shrink-0 cifra font-semibold text-[var(--color-muted)]">
                      Nivel {{ n.nivel }}
                    </span>
                    <span class="text-[var(--color-muted)]">{{ n.descripcion }}</span>
                  </li>
                </ul>
                <div class="mt-3 flex gap-2">
                  <AppButton
                    variant="secondary"
                    size="sm"
                    @click="abrirEditar(c)"
                  >
                    Editar
                  </AppButton>
                  <AppButton
                    variant="ghost"
                    size="sm"
                    class="text-[var(--color-danger)]"
                    @click="eliminar(c)"
                  >
                    Eliminar
                  </AppButton>
                </div>
              </div>
            </details>
          </li>
        </ul>
        <Pagination
          v-if="visibles.length > PAGE_SIZE"
          v-model:page="page"
          class="mt-3"
          :total-items="visibles.length"
          :page-size="PAGE_SIZE"
        />
      </template>
    </SectionCard>

    <AppModal
      v-if="modalAbierto"
      :title="editando ? 'Editar competencia' : 'Nueva competencia'"
      size="lg"
      @close="modalAbierto = false"
    >
      <form
        class="space-y-4"
        @submit.prevent="guardar"
      >
        <p
          v-if="error"
          class="text-sm text-[var(--color-danger)]"
        >
          {{ error }}
        </p>

        <FormField
          v-slot="{ id }"
          label="Nombre de la competencia"
        >
          <input
            :id="id"
            v-model="form.nombre"
            type="text"
            required
            placeholder="ej. Seguridad Integral"
            class="field-input"
          >
        </FormField>

        <FormField
          v-slot="{ id }"
          label="Descripción general"
        >
          <textarea
            :id="id"
            v-model="form.definicion"
            rows="3"
            required
            placeholder="Qué significa esta competencia en tu empresa…"
            class="field-input"
          />
        </FormField>

        <div>
          <div class="mb-2 flex items-center justify-between">
            <p class="text-sm font-medium">
              Niveles
            </p>
            <button
              type="button"
              class="text-xs text-[var(--color-saltup-ink)] hover:underline"
              @click="agregarNivel"
            >
              + Agregar nivel
            </button>
          </div>
          <div class="space-y-3">
            <div
              v-for="(nivel, i) in form.niveles"
              :key="i"
              class="flex gap-2 rounded-lg border border-[var(--color-line)] p-3"
            >
              <input
                v-model.number="nivel.nivel"
                type="number"
                min="1"
                :aria-label="`Número del nivel ${i + 1}`"
                class="field-input h-fit w-16 shrink-0 px-2 py-1"
              >
              <textarea
                v-model="nivel.descripcion"
                rows="2"
                placeholder="Descripción del comportamiento esperado en este nivel…"
                :aria-label="`Descripción del nivel ${nivel.nivel}`"
                class="field-input flex-1 px-2 py-1"
              />
              <button
                type="button"
                class="h-fit shrink-0 text-xs text-[var(--color-danger)] hover:underline"
                @click="quitarNivel(i)"
              >
                Quitar
              </button>
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <AppButton
            variant="secondary"
            @click="modalAbierto = false"
          >
            Cancelar
          </AppButton>
          <AppButton
            type="submit"
            :loading="guardando"
          >
            {{ guardando ? 'Guardando…' : 'Guardar' }}
          </AppButton>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
