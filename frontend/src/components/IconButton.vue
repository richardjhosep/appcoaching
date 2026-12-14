<script setup lang="ts">
withDefaults(defineProps<{ icon: 'ver' | 'editar' | 'eliminar' | 'llave' | 'enviar'; title: string; disabled?: boolean; to?: string }>(), {})
defineEmits<{ click: [] }>()
</script>

<template>
  <component
    :is="to ? 'RouterLink' : 'button'"
    :type="to ? undefined : 'button'"
    :disabled="to ? undefined : disabled"
    :to="to"
    :title="title"
    :aria-label="title"
    class="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40"
    :class="icon === 'eliminar'
      ? 'border-[var(--color-danger)]/30 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10'
      : 'border-[var(--color-line)] text-[var(--color-muted)] hover:bg-[var(--color-parchment)]/60'"
    @click="$emit('click')"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <template v-if="icon === 'ver'">
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" /><circle
          cx="12"
          cy="12"
          r="3"
        />
      </template>
      <template v-else-if="icon === 'llave'">
        <circle
          cx="7.5"
          cy="15.5"
          r="4.5"
        /><path d="m10.7 12.3 9.8-9.8" /><path d="m16 7 3 3" /><path d="m19 4 2 2" />
      </template>
      <template v-else-if="icon === 'enviar'">
        <rect
          x="3"
          y="5"
          width="18"
          height="14"
          rx="2"
        /><path d="m3 7 9 6 9-6" />
      </template>
      <template v-else-if="icon === 'editar'">
        <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </template>
      <template v-else>
        <path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" />
      </template>
    </svg>
  </component>
</template>
