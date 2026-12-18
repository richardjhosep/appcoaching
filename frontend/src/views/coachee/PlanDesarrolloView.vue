<script setup lang="ts">
import { ref, onMounted } from 'vue'
import AppShell from '../../components/AppShell.vue'
import CicloStepper from '../../components/CicloStepper.vue'
import DefinicionTab from '../../components/plan-desarrollo/DefinicionTab.vue'
import HabitoEjecucionTab from '../../components/plan-desarrollo/HabitoEjecucionTab.vue'
import MiCargoTab from '../../components/plan-desarrollo/MiCargoTab.vue'
import FormacionTab from '../../components/plan-desarrollo/FormacionTab.vue'
import SkeletonBlock from '../../components/SkeletonBlock.vue'
import ErrorState from '../../components/ErrorState.vue'
import TabBar from '../../components/TabBar.vue'
import { useCarga } from '../../lib/useCarga'
import { getOwnPlan, type PlanDesarrollo } from '../../api/planesDesarrollo'
import { listCompetenciasParaMiPlan, type Competencia } from '../../api/competencias'
import { getMiCicloActual, getMisCiclos, type Ciclo } from '../../api/ciclos'

const plan = ref<PlanDesarrollo | null>(null)
const competencias = ref<Competencia[]>([])
const cicloActual = ref<Ciclo | null>(null)
// Último ciclo ya cerrado: el certificado y la retroalimentación viven en Progreso, y sin este aviso
// quien terminó su proceso solo ve "no hay un ciclo abierto" sin saber dónde está su certificado.
const ultimoCerrado = ref<Ciclo | null>(null)
const tab = ref<'definicion' | 'habito' | 'formacion' | 'cargo'>('definicion')

const tabs: Array<{ key: 'definicion' | 'habito' | 'formacion' | 'cargo'; label: string }> = [
  { key: 'definicion', label: 'Definición' },
  { key: 'habito', label: 'Hábito y ejecución' },
  { key: 'formacion', label: 'Formación' },
  { key: 'cargo', label: 'Mi cargo' },
]

const { loading, error, recargar } = useCarga(async () => {
  const [p, c, ciclo, ciclos] = await Promise.all([
    getOwnPlan(),
    listCompetenciasParaMiPlan(),
    getMiCicloActual(),
    // Secundario: si falla, solo se omite el aviso.
    getMisCiclos().catch(() => [] as Ciclo[]),
  ])
  ultimoCerrado.value = ciclo
    ? null
    : [...ciclos].filter((x) => x.fechaCierre).sort((a, b) => (b.fechaCierre ?? '').localeCompare(a.fechaCierre ?? ''))[0] ?? null
  plan.value = p
  // La competencia ya elegida se mantiene visible aunque haya salido de la lista de su empresa
  // (ej. el coach cambió las asignadas después), para que el selector no quede en blanco.
  competencias.value = p.competencia && !c.some((x) => x.id === p.competencia!.id)
    ? [...c, { id: p.competencia.id, nombre: p.competencia.nombre, definicion: '', niveles: [], empresaId: null }]
    : c
  cicloActual.value = ciclo
})

onMounted(recargar)

function handleUpdated(updated: PlanDesarrollo) {
  // Varias acciones (agregar un objetivo, guardar la definición, guardar hábito…)
  // disparan cada una su propio refetch/PATCH en paralelo. Si una respuesta más
  // vieja llega después de una más nueva, no debe pisarla: nos quedamos con la
  // que tenga el `updatedAt` más reciente.
  if (plan.value && new Date(updated.updatedAt) < new Date(plan.value.updatedAt)) {
    return
  }
  plan.value = updated
}
</script>

<template>
  <AppShell>
    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <div v-else-if="plan">
      <h1 class="mb-4 font-[family-name:var(--font-heading)] text-xl font-semibold">
        Mi plan de desarrollo
      </h1>
      <RouterLink
        v-if="ultimoCerrado"
        :to="{ name: 'coachee-progreso' }"
        class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-sage)]/40 bg-[var(--color-sage)]/10 p-4 text-sm hover:bg-[var(--color-sage)]/15"
      >
        <span>
          <strong>Tu proceso terminó</strong>
          el {{ new Date(ultimoCerrado.fechaCierre!).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) }}.
          Tu certificado y la retroalimentación de cierre están en Progreso.
        </span>
        <span class="font-medium text-[var(--color-sage)]">Ver en Progreso →</span>
      </RouterLink>
      <CicloStepper
        v-if="!ultimoCerrado"
        class="mb-4"
        :ciclo="cicloActual"
        :plan="plan"
        audiencia="coachee"
      />
      <p
        v-if="plan.comentarioCoach"
        class="mb-4 rounded-lg border border-[var(--color-bronze)]/40 bg-[var(--color-bronze)]/10 p-3 text-sm"
      >
        <strong>Comentario del coach:</strong> {{ plan.comentarioCoach }}
      </p>

      <TabBar
        v-model="tab"
        class="mb-4"
        scroll
        :tabs="tabs"
      />

      <DefinicionTab
        v-if="tab === 'definicion'"
        :plan="plan"
        :competencias="competencias"
        @updated="handleUpdated"
      />
      <HabitoEjecucionTab
        v-else-if="tab === 'habito'"
        :plan="plan"
        @updated="handleUpdated"
      />
      <FormacionTab
        v-else-if="tab === 'formacion'"
        :plan="plan"
      />
      <MiCargoTab v-else />
    </div>
  </AppShell>
</template>
