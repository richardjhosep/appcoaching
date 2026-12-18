<script setup lang="ts">
import NotaConfidencialidadEmpresa from './NotaConfidencialidadEmpresa.vue'
import GlosarioEmpresa from './GlosarioEmpresa.vue'

// Qué ve la empresa, qué no y el glosario, plegados: se leen una vez, no en cada visita.
</script>

<template>
  <details class="group rounded-2xl border border-[var(--color-line)] bg-white print:hidden">
    <summary class="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
      Cómo leer este portal
      <span class="text-xs font-normal text-[var(--color-muted)]">
        <span class="group-open:hidden">Qué ves, qué no y glosario</span>
        <span class="hidden group-open:inline">Ocultar</span>
      </span>
    </summary>
    <div class="space-y-3 px-4 pb-4">
      <NotaConfidencialidadEmpresa />
      <GlosarioEmpresa />
    </div>
  </details>
</template>
