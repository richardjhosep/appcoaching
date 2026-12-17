<script setup lang="ts">
import { computed, ref } from 'vue'
import AppModal from './AppModal.vue'
import AppButton from './AppButton.vue'

// Primer ingreso del coachee: tres pantallas cortas (qué es esto, tu información es tuya, tu
// primer paso) en vez de dejarlo solo frente al tablero. Se muestra una vez; el padre decide
// cuándo y la recuerda.
const props = defineProps<{ nombre?: string }>()
const emit = defineEmits<{ cerrar: []; ir: [destino: 'perfil' | 'plan' | 'sesiones'] }>()

const paso = ref(0)
const TOTAL = 3
const titulo = computed(
  () =>
    [
      props.nombre ? `Te damos la bienvenida, ${props.nombre}` : 'Te damos la bienvenida',
      'Tu información es tuya',
      'Tu primer paso',
    ][paso.value],
)
</script>

<template>
  <AppModal
    :title="titulo"
    @close="emit('cerrar')"
  >
    <div class="space-y-4 text-sm">
      <template v-if="paso === 0">
        <p>
          Este es tu espacio para acompañar tu proceso de coaching: ver tus sesiones, trabajar tu
          plan de desarrollo y registrar lo que vas aprendiendo.
        </p>
        <p class="text-[var(--color-muted)]">
          No tienes que hacerlo todo hoy. Avanza a tu ritmo, sesión a sesión.
        </p>
      </template>
      <template v-else-if="paso === 1">
        <p>Algunas cosas son solo para ti. Tu coach no las ve:</p>
        <ul class="list-inside list-disc space-y-1 text-[var(--color-muted)]">
          <li>Tu aprendizaje de cada sesión.</li>
          <li>Tus compromisos y tu check-in semanal.</li>
          <li>Tu diario de reflexión.</li>
        </ul>
        <p>Lo que decidas compartir, lo decides tú.</p>
      </template>
      <template v-else>
        <p>Para empezar, te sugerimos uno de estos tres pasos:</p>
        <div class="flex flex-col gap-2">
          <AppButton
            variant="secondary"
            @click="emit('ir', 'perfil')"
          >
            Completar mi perfil
          </AppButton>
          <AppButton
            variant="secondary"
            @click="emit('ir', 'plan')"
          >
            Ver mi plan de desarrollo
          </AppButton>
          <AppButton
            variant="secondary"
            @click="emit('ir', 'sesiones')"
          >
            Ver mis sesiones
          </AppButton>
        </div>
      </template>

      <div class="flex items-center justify-between pt-2">
        <span
          class="text-xs text-[var(--color-muted)]"
          aria-live="polite"
        >Paso {{ paso + 1 }} de {{ TOTAL }}</span>
        <div class="flex gap-2">
          <AppButton
            v-if="paso > 0"
            variant="ghost"
            @click="paso -= 1"
          >
            Atrás
          </AppButton>
          <AppButton
            v-if="paso < TOTAL - 1"
            @click="paso += 1"
          >
            Siguiente
          </AppButton>
          <AppButton
            v-else
            variant="ghost"
            @click="emit('cerrar')"
          >
            Explorar por mi cuenta
          </AppButton>
        </div>
      </div>
    </div>
  </AppModal>
</template>
