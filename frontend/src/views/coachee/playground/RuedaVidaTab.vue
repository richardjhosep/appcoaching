<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import SectionCard from '../../../components/SectionCard.vue'
import AppButton from '../../../components/AppButton.vue'
import SkeletonBlock from '../../../components/SkeletonBlock.vue'
import ErrorState from '../../../components/ErrorState.vue'
import { VChart, ECHARTS_INIT_OPTIONS } from '../../../lib/echartsCore'
import { baseOption, resolveColor } from '../../../lib/echartsTheme'
import { getMisRuedas, registrarRueda, type RuedaVida } from '../../../api/ruedaVida'
import { cambios, extremos, promedioRueda } from '../../../lib/ruedaVida'
import { notifyError, notifySuccess } from '../../../lib/notify'
import { useCarga } from '../../../lib/useCarga'

// La rueda de la vida: el coachee puntúa de 1 a 10 qué tan satisfecho está en 8 áreas. Cada
// medición se guarda y la siguiente se compara con la anterior. 100 % privada del coachee.
const areas = ref<string[]>([])
const ruedas = ref<RuedaVida[]>([])
const valores = reactive<Record<string, number>>({})
const guardando = ref(false)

const { loading, error, recargar } = useCarga(async () => {
  const r = await getMisRuedas()
  areas.value = r.areas
  ruedas.value = r.ruedas
  // Parte desde la última rueda (o desde 5) para que ajustar sea más rápido que empezar de cero.
  for (const a of r.areas) valores[a] = r.ruedas[0]?.puntajes[a] ?? 5
})
onMounted(recargar)

const ultima = computed(() => ruedas.value[0])
const anterior = computed(() => ruedas.value[1])
const lectura = computed(() => (ultima.value ? extremos(ultima.value.puntajes) : null))
const diferencias = computed(() => (ultima.value ? cambios(ultima.value, anterior.value) : null))

function fecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })
}

async function guardar() {
  guardando.value = true
  try {
    const nueva = await registrarRueda({ ...valores })
    ruedas.value = [nueva, ...ruedas.value]
    await notifySuccess('Rueda guardada', 'Puedes volver a medirla cuando quieras para ver cómo cambias.')
  } catch (e) {
    await notifyError('No pudimos guardar tu rueda', e instanceof Error ? e.message : undefined)
  } finally {
    guardando.value = false
  }
}

const option = computed(() => {
  const sage = resolveColor('--color-sage')
  const amber = resolveColor('--color-amber')
  const line = resolveColor('--color-line')
  const serie = (r: RuedaVida) => areas.value.map((a) => r.puntajes[a] ?? 0)
  const series: Array<Record<string, unknown>> = []
  if (anterior.value) {
    series.push({
      name: `Antes (${fecha(anterior.value.createdAt)})`,
      value: serie(anterior.value),
      lineStyle: { color: amber, type: 'dashed', width: 2 },
      itemStyle: { color: amber },
      areaStyle: { opacity: 0 },
    })
  }
  if (ultima.value) {
    series.push({
      name: `Última (${fecha(ultima.value.createdAt)})`,
      value: serie(ultima.value),
      lineStyle: { color: sage, width: 3 },
      itemStyle: { color: sage },
      areaStyle: { color: sage, opacity: 0.18 },
    })
  }
  return {
    ...baseOption(),
    radar: {
      indicator: areas.value.map((name) => ({ name, max: 10 })),
      radius: '68%',
      splitNumber: 5,
      axisName: { color: resolveColor('--color-ink'), fontSize: 12 },
      splitLine: { lineStyle: { color: line } },
      splitArea: { show: false },
      axisLine: { lineStyle: { color: line } },
    },
    series: [{ type: 'radar', data: series, symbolSize: 6 }],
  }
})

const resumenAria = computed(() =>
  ultima.value
    ? `Rueda de la vida del ${fecha(ultima.value.createdAt)}: ${areas.value.map((a) => `${a} ${ultima.value!.puntajes[a]}`).join(', ')}.`
    : '',
)
</script>

<template>
  <SkeletonBlock v-if="loading" />
  <ErrorState
    v-else-if="error"
    :description="error"
    @retry="recargar"
  />
  <div
    v-else
    class="grid items-start gap-4 lg:grid-cols-2"
  >
    <SectionCard
      title="Rueda de la vida"
      icon="objetivo"
    >
      <p class="mb-4 text-sm text-[var(--color-muted)]">
        ¿Qué tan satisfecho estás hoy en cada área? 1 es "nada" y 10 es "plenamente". No hay
        respuestas correctas: sirve para ver dónde poner tu atención. Solo tú la ves.
      </p>
      <form
        class="space-y-3"
        @submit.prevent="guardar"
      >
        <div
          v-for="a in areas"
          :key="a"
          class="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3"
        >
          <label
            :for="`rueda-${a}`"
            class="text-sm"
          >{{ a }}</label>
          <input
            :id="`rueda-${a}`"
            v-model.number="valores[a]"
            type="range"
            min="1"
            max="10"
            step="1"
            class="w-full accent-[var(--color-sage)]"
          >
          <span class="cifra text-right text-sm font-semibold">{{ valores[a] }}</span>
        </div>
        <div class="flex items-center justify-between pt-2">
          <span class="text-xs text-[var(--color-muted)]">Promedio: {{ promedioRueda(valores) }}</span>
          <AppButton
            type="submit"
            :loading="guardando"
          >
            {{ guardando ? 'Guardando…' : 'Guardar mi rueda' }}
          </AppButton>
        </div>
      </form>
    </SectionCard>

    <SectionCard
      title="Tu rueda"
      icon="progreso"
    >
      <p
        v-if="!ultima"
        class="text-sm text-[var(--color-muted)]"
      >
        Cuando guardes tu primera rueda, la verás dibujada aquí. Más adelante podrás compararla
        con la de hoy.
      </p>
      <template v-else>
        <VChart
          :option="option"
          :init-options="ECHARTS_INIT_OPTIONS"
          autoresize
          class="h-72 w-full"
          role="img"
          :aria-label="resumenAria"
        />
        <p
          v-if="lectura"
          class="mt-2 text-sm"
        >
          Tu área más alta es <strong>{{ lectura.alta }}</strong> y la que más atención te pide es
          <strong>{{ lectura.baja }}</strong>.
        </p>
        <ul
          v-if="diferencias"
          class="mt-2 flex flex-wrap gap-1.5 text-xs"
          aria-label="Cambios desde tu rueda anterior"
        >
          <li
            v-for="(d, area) in diferencias"
            :key="area"
            class="rounded-full px-2.5 py-0.5"
            :class="d > 0 ? 'bg-[var(--color-sage)]/15 text-[var(--color-sage)]' : d < 0 ? 'bg-[var(--color-bronze)]/15 text-[var(--color-bronze)]' : 'bg-[var(--color-parchment)] text-[var(--color-muted)]'"
          >
            {{ area }} {{ d > 0 ? `+${d}` : d === 0 ? '=' : d }}
          </li>
        </ul>
        <p class="mt-2 text-xs text-[var(--color-muted)]">
          {{ ruedas.length }} {{ ruedas.length === 1 ? 'medición guardada' : 'mediciones guardadas' }}.
        </p>
      </template>
    </SectionCard>
  </div>
</template>
