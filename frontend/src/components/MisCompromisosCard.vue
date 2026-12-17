<script setup lang="ts">
import { ref, watch } from 'vue'
import NavIcon from './NavIcon.vue'
import SectionCard from './SectionCard.vue'
import { marcarCompromiso, type Compromiso } from '../api/compromisos'
import { notifyError } from '../lib/notify'

// Los compromisos que el coachee se propuso tras sus sesiones, a la vista en la portada. Al
// marcar uno como cumplido se pregunta nada: un clic y queda (se puede deshacer en Sesiones).
const props = defineProps<{ abiertos: Compromiso[]; cumplidos: number }>()
const emit = defineEmits<{ cumplido: [] }>()

const lista = ref<Compromiso[]>([...props.abiertos])
watch(
  () => props.abiertos,
  (nuevos) => {
    lista.value = [...nuevos]
  },
)
const guardando = ref<string | null>(null)

async function cumplir(c: Compromiso) {
  guardando.value = c.id
  try {
    await marcarCompromiso(c.id, true)
    lista.value = lista.value.filter((x) => x.id !== c.id)
    emit('cumplido')
  } catch (e) {
    await notifyError('No pudimos guardarlo', e instanceof Error ? e.message : undefined)
  } finally {
    guardando.value = null
  }
}
</script>

<template>
  <SectionCard
    title="Mis compromisos"
    icon="lista"
  >
    <p
      v-if="lista.length === 0"
      class="text-sm text-[var(--color-muted)]"
    >
      <template v-if="cumplidos > 0">
        ¡Bien! Llevas {{ cumplidos }} compromiso{{ cumplidos === 1 ? '' : 's' }} cumplido{{ cumplidos === 1 ? '' : 's' }}.
        Después de tu próxima sesión puedes anotar los nuevos.
      </template>
      <template v-else>
        Después de cada sesión puedes anotar aquí lo que te propones hacer. Solo tú lo ves.
      </template>
    </p>
    <template v-else>
      <p class="mb-2 text-sm text-[var(--color-muted)]">
        ¿Cómo vas con lo que te propusiste?
      </p>
      <ul class="space-y-1.5">
        <li
          v-for="c in lista"
          :key="c.id"
          class="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-line)]/60 px-3 py-2 text-sm"
        >
          <span>{{ c.texto }}</span>
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-sage)]/40 px-3 py-1 text-xs font-medium text-[var(--color-sage)] transition hover:bg-[var(--color-sage)]/10 disabled:opacity-50"
            :disabled="guardando === c.id"
            :aria-label="`Marcar como cumplido: ${c.texto}`"
            @click="cumplir(c)"
          >
            <NavIcon
              name="check"
              :size="14"
              aria-hidden="true"
            />
            Cumplido
          </button>
        </li>
      </ul>
      <p
        v-if="cumplidos > 0"
        class="mt-2 text-xs text-[var(--color-muted)]"
      >
        {{ cumplidos }} cumplido{{ cumplidos === 1 ? '' : 's' }} hasta ahora.
      </p>
    </template>
  </SectionCard>
</template>
