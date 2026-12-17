<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import SectionCard from './SectionCard.vue'
import AppButton from './AppButton.vue'
import NavIcon from './NavIcon.vue'
import { compartirCheckins, getMisCheckins, registrarCheckin, type Checkin } from '../api/checkins'
import { notifyError, notifySuccess } from '../lib/notify'

// "¿Cómo te sientes esta semana?" de 1 a 10, en 30 segundos. Privado del coachee. Con `detalle`
// muestra además la evolución de las últimas semanas. Es un complemento: si no carga, no estorba.
const props = withDefaults(defineProps<{ detalle?: boolean }>(), { detalle: false })

const cargando = ref(true)
const falloCarga = ref(false)
const estaSemana = ref<Checkin | null>(null)
const historial = ref<Checkin[]>([])
const guardando = ref(false)
const cambiando = ref(false)
const compartido = ref(false)
const cambiandoCompartir = ref(false)

onMounted(async () => {
  try {
    const r = await getMisCheckins()
    estaSemana.value = r.estaSemana
    historial.value = r.historial
    compartido.value = r.compartido
  } catch {
    falloCarga.value = true
  } finally {
    cargando.value = false
  }
})

async function elegir(valor: number) {
  guardando.value = true
  try {
    const guardado = await registrarCheckin(valor)
    estaSemana.value = guardado
    historial.value = [...historial.value.filter((c) => c.id !== guardado.id), guardado]
    cambiando.value = false
    await notifySuccess('¡Gracias!', 'Anotamos cómo te sientes esta semana.')
  } catch (e) {
    await notifyError('No pudimos guardarlo', e instanceof Error ? e.message : undefined)
  } finally {
    guardando.value = false
  }
}

async function alternarCompartir() {
  cambiandoCompartir.value = true
  try {
    compartido.value = (await compartirCheckins(!compartido.value)).compartido
  } catch (e) {
    await notifyError('No pudimos guardar tu preferencia', e instanceof Error ? e.message : undefined)
  } finally {
    cambiandoCompartir.value = false
  }
}

const mostrarOpciones = computed(() => !estaSemana.value || cambiando.value)

// Mini gráfico: una polilínea de 1 a 10 en un SVG simple (accesible vía el resumen en texto).
const ANCHO = 240
const ALTO = 56
const puntos = computed(() => {
  const h = historial.value
  if (h.length < 2) return []
  return h.map((c, i) => ({
    x: (i / (h.length - 1)) * (ANCHO - 16) + 8,
    y: ALTO - 8 - ((c.valor - 1) / 9) * (ALTO - 16),
  }))
})
const resumenGrafico = computed(
  () => `Tus últimos check-ins: ${historial.value.map((c) => c.valor).join(', ')} (de 1 a 10).`,
)
</script>

<template>
  <SectionCard
    v-if="!cargando && !falloCarga"
    title="¿Cómo te sientes esta semana?"
    icon="progreso"
  >
    <div v-if="mostrarOpciones">
      <p class="mb-2 text-sm text-[var(--color-muted)]">
        1 es "muy mal" y 10 es "excelente". {{ compartido ? 'Tu coach también lo ve.' : 'Por defecto solo tú lo ves.' }}
      </p>
      <div
        class="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Cómo te sientes esta semana, de 1 a 10"
      >
        <button
          v-for="n in 10"
          :key="n"
          type="button"
          class="h-10 w-10 rounded-lg border text-sm font-medium transition hover:bg-[var(--color-parchment)]/70 disabled:opacity-50"
          :class="estaSemana?.valor === n ? 'border-[var(--color-sage)] bg-[var(--color-sage)] text-white hover:bg-[var(--color-sage)]' : 'border-[var(--color-line)] bg-white'"
          :disabled="guardando"
          :aria-pressed="estaSemana?.valor === n"
          @click="elegir(n)"
        >
          {{ n }}
        </button>
      </div>
    </div>
    <div
      v-else
      class="flex flex-wrap items-center gap-3"
    >
      <span class="flex items-baseline gap-1">
        <span class="cifra font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-sage)]">{{ estaSemana!.valor }}</span>
        <span class="text-sm text-[var(--color-muted)]">de 10 esta semana</span>
      </span>
      <AppButton
        variant="secondary"
        size="sm"
        aria-label="Cambiar cómo me siento esta semana"
        @click="cambiando = true"
      >
        <NavIcon
          name="editar"
          :size="14"
          class="mr-1.5"
          aria-hidden="true"
        />
        Cambiar
      </AppButton>
    </div>

    <figure
      v-if="props.detalle && puntos.length"
      class="mt-4"
    >
      <svg
        :viewBox="`0 0 ${ANCHO} ${ALTO}`"
        class="h-16 w-full max-w-xs"
        role="img"
        :aria-label="resumenGrafico"
      >
        <polyline
          :points="puntos.map((p) => `${p.x},${p.y}`).join(' ')"
          fill="none"
          stroke="var(--color-sage)"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle
          v-for="(p, i) in puntos"
          :key="i"
          :cx="p.x"
          :cy="p.y"
          r="3"
          fill="var(--color-sage)"
        />
      </svg>
      <figcaption class="text-xs text-[var(--color-muted)]">
        Tus últimas {{ historial.length }} semanas
      </figcaption>
    </figure>
    <label class="mt-3 flex cursor-pointer items-start gap-2 text-xs text-[var(--color-muted)]">
      <input
        type="checkbox"
        class="mt-0.5 accent-[var(--color-sage)]"
        :checked="compartido"
        :disabled="cambiandoCompartir"
        @change="alternarCompartir"
      >
      <span>Compartir mis check-ins con mi coach. Puedes cambiarlo cuando quieras; si lo apagas, deja de verlos.</span>
    </label>
  </SectionCard>
</template>
