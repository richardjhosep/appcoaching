<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppButton from './AppButton.vue'
import FormField from './FormField.vue'
import NavIcon from './NavIcon.vue'
import RatingSelector from './RatingSelector.vue'

// La reflexión posterior a una sesión, en 4 pasos cortos (una pregunta a la vez) en vez de un
// formulario largo. Todos los pasos quedan en el DOM (solo se oculta el que no toca) para que el
// borrador y la validación sean los mismos de siempre; el padre decide cuándo guardar y publicar.
export interface FormReflexion {
  aprendizaje: string
  utilidad: number | null
  cercaniaObjetivo: number | null
  recomendacion: string
  temasProximaSesion: string
}
export interface ErroresReflexion {
  aprendizaje?: string
  utilidad?: string
  cercania?: string
}

const props = defineProps<{
  form: FormReflexion
  errores?: ErroresReflexion
  error?: string
  objetivo?: string | null
  guardando?: boolean
  publicando?: boolean
  leyendasUtilidad: Record<number, string>
  leyendasCercania: Record<number, string>
}>()
const emit = defineEmits<{ borrador: []; publicar: [] }>()

const f = props.form
const TITULOS = ['¿Qué te llevas de esta sesión?', '¿Cómo te fue?', 'Para tu coach', 'Revisa y publica']
const paso = ref(0)
const ultimo = TITULOS.length - 1

// Si al publicar falta algo, se lleva al primer paso con error (el 1.º es el aprendizaje, el 2.º las escalas).
watch(
  () => props.errores,
  (e) => {
    if (e?.aprendizaje) paso.value = 0
    else if (e?.utilidad || e?.cercania) paso.value = 1
  },
  { deep: true },
)

const resumenListo = computed(() => !!f.aprendizaje.trim() && f.utilidad != null && f.cercaniaObjetivo != null)
</script>

<template>
  <div class="space-y-4 rounded-xl border border-[var(--color-line)]/60 bg-[var(--color-parchment)]/30 p-4">
    <div>
      <p class="flex items-center gap-1.5 text-xs font-medium text-[var(--color-muted)]">
        <NavIcon
          name="lista"
          :size="14"
        />
        Tu reflexión · paso {{ paso + 1 }} de {{ TITULOS.length }}
      </p>
      <div
        class="mt-2 flex gap-1"
        aria-hidden="true"
      >
        <span
          v-for="(_, i) in TITULOS"
          :key="i"
          class="h-1.5 flex-1 rounded-full transition-colors"
          :class="i <= paso ? 'bg-[var(--color-sage)]' : 'bg-[var(--color-line)]'"
        />
      </div>
      <h3 class="mt-3 font-[family-name:var(--font-heading)] text-base font-semibold">
        {{ TITULOS[paso] }}
      </h3>
    </div>

    <p
      v-if="error"
      class="text-sm text-[var(--color-danger)]"
    >
      {{ error }}
    </p>

    <div v-show="paso === 0">
      <p
        v-if="objetivo"
        class="mb-3 flex items-start gap-1.5 rounded-lg bg-white p-2 text-sm"
      >
        <NavIcon
          name="objetivo"
          :size="14"
          class="mt-0.5 shrink-0 text-[var(--color-bronze)]"
          aria-hidden="true"
        />
        <span><strong>Tu objetivo:</strong> {{ objetivo }}</span>
      </p>
      <FormField
        label="Aprendizaje principal — es confidencial: tu coach no lo ve"
        :error="errores?.aprendizaje"
      >
        <template #default="{ id, describedby, invalid }">
          <textarea
            :id="id"
            v-model="f.aprendizaje"
            rows="3"
            class="field-input"
            :aria-describedby="describedby"
            :aria-invalid="invalid"
          />
        </template>
      </FormField>
    </div>

    <div
      v-show="paso === 1"
      class="grid gap-4 sm:grid-cols-2"
    >
      <div>
        <p class="text-sm font-medium">
          Utilidad de la sesión (5 a 1)
        </p>
        <RatingSelector
          v-model="f.utilidad"
          class="mt-1"
          :max="5"
          :leyendas="leyendasUtilidad"
          label="Utilidad de la sesión, de 5 a 1"
          :invalid="!!errores?.utilidad"
        />
        <p
          v-if="errores?.utilidad"
          role="alert"
          class="mt-1 text-xs text-[var(--color-danger)]"
        >
          {{ errores.utilidad }}
        </p>
      </div>
      <div>
        <p class="text-sm font-medium">
          Qué tan cerca estás de tu objetivo (10 a 1)
        </p>
        <RatingSelector
          v-model="f.cercaniaObjetivo"
          class="mt-1"
          :max="10"
          :leyendas="leyendasCercania"
          label="Qué tan cerca estás de tu objetivo, de 10 a 1"
          :invalid="!!errores?.cercania"
        />
        <p
          v-if="errores?.cercania"
          role="alert"
          class="mt-1 text-xs text-[var(--color-danger)]"
        >
          {{ errores.cercania }}
        </p>
      </div>
    </div>

    <div
      v-show="paso === 2"
      class="space-y-3"
    >
      <p class="text-xs text-[var(--color-muted)]">
        Opcional. Estas dos respuestas sí las ve tu coach.
      </p>
      <FormField label="Mi recomendación para seguir mejorando el proceso de coaching es...">
        <template #default="{ id }">
          <textarea
            :id="id"
            v-model="f.recomendacion"
            rows="2"
            class="field-input"
          />
        </template>
      </FormField>
      <FormField label="Tema a tratar en la próxima sesión">
        <template #default="{ id }">
          <textarea
            :id="id"
            v-model="f.temasProximaSesion"
            rows="2"
            class="field-input"
          />
        </template>
      </FormField>
    </div>

    <div
      v-show="paso === 3"
      class="space-y-2 text-sm"
    >
      <p class="text-xs text-[var(--color-muted)]">
        Al publicarla queda cerrada. Tu aprendizaje es solo tuyo; la utilidad, la cercanía, tu recomendación y el tema para la próxima sesión los verá tu coach.
      </p>
      <ul class="divide-y divide-[var(--color-line)] rounded-lg border border-[var(--color-line)] bg-white">
        <li class="px-3 py-2">
          <span class="text-xs text-[var(--color-muted)]">Aprendizaje (privado)</span><br>
          {{ f.aprendizaje.trim() || '—' }}
        </li>
        <li class="px-3 py-2">
          <span class="text-xs text-[var(--color-muted)]">Utilidad</span><br>
          {{ f.utilidad != null ? `${f.utilidad}/5` : '—' }}
        </li>
        <li class="px-3 py-2">
          <span class="text-xs text-[var(--color-muted)]">Cercanía al objetivo</span><br>
          {{ f.cercaniaObjetivo != null ? `${f.cercaniaObjetivo}/10` : '—' }}
        </li>
      </ul>
      <p
        v-if="!resumenListo"
        class="text-xs text-[var(--color-bronze)]"
      >
        Falta completar algo obligatorio: al publicar te llevamos al paso que corresponde.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <AppButton
        v-if="paso > 0"
        variant="ghost"
        @click="paso -= 1"
      >
        Atrás
      </AppButton>
      <AppButton
        v-if="paso < ultimo"
        @click="paso += 1"
      >
        Siguiente
      </AppButton>
      <AppButton
        v-else
        :loading="publicando"
        @click="emit('publicar')"
      >
        Publicar
      </AppButton>
      <AppButton
        class="ml-auto"
        variant="secondary"
        :disabled="guardando"
        @click="emit('borrador')"
      >
        Guardar borrador
      </AppButton>
    </div>
  </div>
</template>
