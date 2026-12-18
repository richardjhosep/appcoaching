<script setup lang="ts">
// Contenedor verde de bienvenida compartido por la portada del coachee y el panorama del coach:
// degradado, sombra y el anillo de marca como marca de agua. El anillo se recorta en su propia
// capa para que el contenido (p. ej. el desplegable del buscador) pueda sobresalir del bloque.
defineProps<{ etiqueta: string }>()
</script>

<template>
  <section
    class="entrada relative rounded-3xl bg-gradient-to-br from-[var(--color-forest)] to-[#1d5a41] p-6 text-white shadow-[var(--shadow-card)] sm:p-8"
    :aria-label="etiqueta"
  >
    <div
      class="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
      aria-hidden="true"
    >
      <svg
        class="absolute -right-10 -top-10 h-56 w-56 opacity-[0.12]"
        viewBox="0 0 100 100"
        fill="none"
        stroke-linecap="round"
      >
        <path
          d="M 45.6 91.8 A 42 42 0 0 1 45.6 8.2"
          stroke="#fff"
          stroke-width="5"
        />
        <path
          d="M 54.4 8.2 A 42 42 0 0 1 54.4 91.8"
          stroke="var(--color-amber)"
          stroke-width="5"
        />
      </svg>
    </div>
    <div class="relative">
      <slot />
    </div>
  </section>
</template>
