<script setup lang="ts">
import NavIcon from './NavIcon.vue'
import type { Hito } from '../lib/hitos'

// Reconocimientos del recorrido. Los logrados se ven a color; los pendientes, apagados pero
// con la indicación de cómo conseguirlos (motivan sin presionar).
defineProps<{ hitos: Hito[] }>()
</script>

<template>
  <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
    <li
      v-for="(h, i) in hitos"
      :key="h.id"
      class="entrada flex flex-col items-center gap-2 rounded-2xl border p-3 text-center"
      :class="h.logrado ? 'border-[var(--color-amber)]/50 bg-[var(--color-amber)]/10' : 'border-dashed border-[var(--color-line)] bg-white/60'"
      :style="{ animationDelay: `${i * 60}ms` }"
      :data-logrado="h.logrado"
    >
      <span
        class="flex h-10 w-10 items-center justify-center rounded-full"
        :class="h.logrado ? 'bg-[var(--color-amber)] text-[var(--color-ink)]' : 'bg-[var(--color-parchment)] text-[var(--color-muted)]'"
        aria-hidden="true"
      >
        <NavIcon
          :name="h.logrado ? 'trofeo' : 'check'"
          :size="18"
        />
      </span>
      <span
        class="text-sm font-semibold"
        :class="h.logrado ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]'"
      >
        {{ h.titulo }}
      </span>
      <span class="text-xs text-[var(--color-muted)]">{{ h.detalle }}</span>
      <span class="sr-only">{{ h.logrado ? 'Logrado' : 'Pendiente' }}</span>
    </li>
  </ul>
</template>
