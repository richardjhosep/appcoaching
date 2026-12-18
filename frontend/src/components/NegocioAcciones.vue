<script setup lang="ts">
import { onMounted, ref } from 'vue'

// Botones "Exportar Excel" / "Imprimir / PDF" de las pestañas de Negocio. Se montan en la fila de
// las pestañas (#negocio-acciones, en NegocioView); si ese destino no existe, quedan en línea.
defineEmits<{ exportar: []; imprimir: [] }>()

const hayDestino = ref(false)
onMounted(() => {
  hayDestino.value = document.getElementById('negocio-acciones') !== null
})
</script>

<template>
  <Teleport
    to="#negocio-acciones"
    defer
    :disabled="!hayDestino"
  >
    <div class="mb-4 flex items-center gap-2 print:hidden sm:mb-0">
      <button
        class="rounded-lg border border-[var(--color-line)] px-3 py-2 text-xs hover:bg-[var(--color-parchment)]/50"
        @click="$emit('exportar')"
      >
        Exportar Excel
      </button>
      <button
        class="rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs text-[var(--color-on-primary)]"
        @click="$emit('imprimir')"
      >
        Imprimir / PDF
      </button>
    </div>
  </Teleport>
</template>
