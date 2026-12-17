<script setup lang="ts">
// Un solo panel con varias cifras en columnas separadas por líneas finas, en vez de una tarjeta por
// dato: etiqueta pequeña arriba, cifra grande, detalle opcional. Cada columna puede llevar una
// acción en el slot con su `key` (p. ej. un botón bajo la cifra).
export interface ColumnaKpi {
  key: string
  etiqueta: string
  valor: string | number
  detalle?: string | null
  /** Color de la cifra: 'sage' (bien), 'bronze' (atención) o por defecto tinta. */
  tono?: 'sage' | 'bronze' | null
  /** false = el valor es un texto corrido (p. ej. un objetivo), no una cifra grande. */
  grande?: boolean
}

defineProps<{ columnas: ColumnaKpi[]; titulo?: string; etiquetaAria?: string; plano?: boolean }>()
</script>

<template>
  <section
    :class="plano ? '' : 'rounded-2xl border border-[var(--color-line)] bg-white'"
    :aria-label="etiquetaAria ?? titulo"
  >
    <h2
      v-if="titulo"
      class="px-4 pt-3 font-[family-name:var(--font-heading)] text-sm font-semibold"
    >
      {{ titulo }}
    </h2>
    <dl
      class="grid divide-y divide-[var(--color-line)] sm:divide-x sm:divide-y-0"
      :style="{ gridTemplateColumns: `repeat(auto-fit, minmax(10rem, 1fr))` }"
    >
      <div
        v-for="c in columnas"
        :key="c.key"
        class="min-w-0 px-4 py-3"
      >
        <dt class="text-xs font-medium text-[var(--color-muted)]">
          {{ c.etiqueta }}
        </dt>
        <dd
          class="mt-0.5"
          :class="[
            c.grande === false ? 'whitespace-pre-line text-sm' : 'cifra font-[family-name:var(--font-heading)] text-2xl font-semibold',
            c.tono === 'sage' ? 'text-[var(--color-sage)]' : c.tono === 'bronze' ? 'text-[var(--color-bronze)]' : 'text-[var(--color-ink)]',
          ]"
        >
          {{ c.valor }}
        </dd>
        <p
          v-if="c.detalle"
          class="mt-0.5 text-xs text-[var(--color-muted)]"
        >
          {{ c.detalle }}
        </p>
        <slot :name="c.key" />
      </div>
    </dl>
    <slot />
  </section>
</template>
