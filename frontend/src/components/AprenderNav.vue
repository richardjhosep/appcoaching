<script setup lang="ts" generic="T extends string">
import NavIcon from './NavIcon.vue'

// Navegación de "Aprender": tarjetas en cuadrícula en vez de una barra de pestañas — entran todas
// sin scroll horizontal, cada una con ícono y un detalle opcional ("3 recursos", "2 por hacer").
// Cada grupo es un `tablist` (Material / Práctica); comparten la clave activa.
export interface ItemAprender<K> {
  key: K
  label: string
  icon: string
  /** Texto corto bajo el nombre; no se muestra si está vacío (nada de "0"). */
  detalle?: string | null
}

defineProps<{ titulo?: string; items: ItemAprender<T>[]; modelValue: T; columnas?: string }>()
defineEmits<{ 'update:modelValue': [T] }>()
</script>

<template>
  <section>
    <h2
      v-if="titulo"
      class="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]"
    >
      {{ titulo }}
    </h2>
    <div
      role="tablist"
      :aria-label="titulo ?? 'Secciones de Aprender'"
      class="grid gap-2"
      :class="columnas ?? 'grid-cols-2 lg:grid-cols-3'"
    >
      <button
        v-for="i in items"
        :key="i.key"
        type="button"
        role="tab"
        :aria-selected="modelValue === i.key"
        class="group flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 text-left transition hover:-translate-y-px hover:shadow-sm"
        :class="modelValue === i.key
          ? 'border-[var(--color-sage)] bg-[var(--color-sage)] text-white shadow-sm'
          : 'border-[var(--color-line)] bg-white hover:border-[var(--color-sage)]/50'"
        @click="$emit('update:modelValue', i.key)"
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          :class="modelValue === i.key ? 'bg-white/20 text-white' : 'bg-[var(--color-sage)]/10 text-[var(--color-sage)]'"
        >
          <NavIcon
            :name="i.icon"
            :size="18"
          />
        </span>
        <span class="min-w-0">
          <span class="block line-clamp-2 text-sm font-medium leading-tight">{{ i.label }}</span>{{ ' ' }}
          <span
            v-if="i.detalle"
            class="block truncate text-xs leading-tight"
            :class="modelValue === i.key ? 'text-white/80' : 'text-[var(--color-muted)]'"
          >{{ i.detalle }}</span>
        </span>
      </button>
    </div>
  </section>
</template>
