<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import AppShell from '../../components/AppShell.vue'
import AutoconocimientoPanel from '../../components/AutoconocimientoPanel.vue'
import SectionCard from '../../components/SectionCard.vue'
import SkeletonBlock from '../../components/SkeletonBlock.vue'
import ErrorState from '../../components/ErrorState.vue'
import AppButton from '../../components/AppButton.vue'
import FormField from '../../components/FormField.vue'
import { useCarga } from '../../lib/useCarga'
import { notifyError, notifySuccess } from '../../lib/notify'
import { iniciales } from '../../lib/avatar'
import { ApiError } from '../../api/client'
import {
  getMyCoachee,
  actualizarMiPerfil,
  subirFotoCoachee,
  obtenerUrlMiFotoCoachee,
  type Coachee,
} from '../../api/coachees'

const coachee = ref<Coachee | null>(null)
const fotoUrl = ref<string | null>(null)

const form = reactive({
  telefono: '',
  emailContacto: '',
  bio: '',
  compartirPerfilConCoach: false,
})
const guardando = ref(false)
const subiendoFoto = ref(false)

function aplicarCoachee(c: Coachee) {
  coachee.value = c
  form.telefono = c.telefono ?? ''
  form.emailContacto = c.emailContacto ?? ''
  form.bio = c.bio ?? ''
  form.compartirPerfilConCoach = c.compartirPerfilConCoach
}

async function cargarFoto() {
  fotoUrl.value = coachee.value?.fotoPath ? await obtenerUrlMiFotoCoachee() : null
}

const { loading, error, recargar } = useCarga(async () => {
  aplicarCoachee(await getMyCoachee())
  // La foto es secundaria: si falla, el perfil se muestra con iniciales.
  await cargarFoto().catch(() => {
    fotoUrl.value = null
  })
})
onMounted(recargar)

async function guardar() {
  guardando.value = true
  try {
    aplicarCoachee(
      await actualizarMiPerfil({
        telefono: form.telefono.trim() || undefined,
        emailContacto: form.emailContacto.trim() || undefined,
        bio: form.bio.trim() || undefined,
        compartirPerfilConCoach: form.compartirPerfilConCoach,
      }),
    )
    await notifySuccess('Perfil actualizado')
  } catch (err) {
    await notifyError('No se pudo guardar', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  } finally {
    guardando.value = false
  }
}

async function onFotoChange(e: Event) {
  const input = e.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return
  subiendoFoto.value = true
  try {
    aplicarCoachee(await subirFotoCoachee(archivo))
    await cargarFoto()
    await notifySuccess('Foto actualizada')
  } catch (err) {
    await notifyError('No se pudo subir la foto', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
    input.value = ''
  } finally {
    subiendoFoto.value = false
  }
}
</script>

<template>
  <AppShell>
    <h1 class="mb-1 font-[family-name:var(--font-heading)] text-xl font-semibold">
      Mi perfil
    </h1>
    <p class="mb-4 text-sm text-[var(--color-muted)]">
      Tu información personal — nadie la ve salvo que tú lo decidas.
    </p>

    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <div
      v-else-if="coachee"
      class="space-y-4"
    >
      <!-- Cabecera de perfil: la foto grande y el nombre al frente, en vez de una tarjeta más. -->
      <section
        class="entrada flex flex-wrap items-center gap-5 rounded-3xl bg-gradient-to-br from-[var(--color-forest)] to-[#1d5a41] p-6 text-white"
        aria-label="Tu perfil"
      >
        <img
          v-if="fotoUrl"
          :src="fotoUrl"
          alt=""
          class="h-24 w-24 shrink-0 rounded-full border-4 border-white/25 object-cover"
        >
        <div
          v-else
          class="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-white/25 bg-white/15 text-3xl font-semibold"
        >
          {{ iniciales(coachee.nombre) }}
        </div>
        <div class="min-w-0">
          <p class="font-[family-name:var(--font-display)] text-2xl font-medium sm:text-3xl">
            {{ coachee.nombre }}
          </p>
          <label
            class="mt-2 inline-flex cursor-pointer items-center rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium transition hover:bg-white/10 focus-within:outline focus-within:outline-2 focus-within:outline-white"
            :class="{ 'pointer-events-none opacity-60': subiendoFoto }"
          >
            {{ fotoUrl ? 'Reemplazar foto' : 'Subir foto' }}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              :disabled="subiendoFoto"
              class="sr-only"
              @change="onFotoChange"
            >
          </label>
        </div>
      </section>

      <SectionCard
        title="Datos"
        icon="contacto"
      >
        <form
          class="space-y-3"
          @submit.prevent="guardar"
        >
          <div class="grid gap-3 lg:grid-cols-3">
            <FormField
              label="Nombre"
              hint="Lo define tu coach — escríbele si necesitas corregirlo."
            >
              <template #default="{ id, describedby }">
                <input
                  :id="id"
                  :value="coachee.nombre"
                  type="text"
                  disabled
                  class="field-input bg-[var(--color-parchment)]/40 text-[var(--color-muted)]"
                  :aria-describedby="describedby"
                >
              </template>
            </FormField>
            <FormField label="Teléfono">
              <template #default="{ id }">
                <input
                  :id="id"
                  v-model="form.telefono"
                  type="tel"
                  autocomplete="tel"
                  class="field-input"
                >
              </template>
            </FormField>
            <FormField label="Email de contacto">
              <template #default="{ id }">
                <input
                  :id="id"
                  v-model="form.emailContacto"
                  type="email"
                  autocomplete="email"
                  class="field-input"
                >
              </template>
            </FormField>
          </div>

          <FormField label="Sobre mí (opcional)">
            <template #default="{ id }">
              <textarea
                :id="id"
                v-model="form.bio"
                rows="3"
                placeholder="Cuéntanos algo sobre ti — intereses, qué te gustaría lograr, lo que quieras compartir."
                class="field-input"
              />
            </template>
          </FormField>

          <label class="flex items-start gap-3 rounded-lg border border-[var(--color-line)] p-3 text-sm">
            <input
              v-model="form.compartirPerfilConCoach"
              type="checkbox"
              class="mt-0.5"
            >
            <span>
              <span class="block font-medium">Mi coach puede ver mi perfil</span>
              <span class="block text-xs text-[var(--color-muted)]">
                Si lo activas, tu coach podrá ver tu foto y lo que escribiste en "Sobre mí".
                Distinto del consentimiento del proceso de coaching — esto es solo tu
                presentación personal, y lo puedes desactivar cuando quieras.
              </span>
            </span>
          </label>

          <div class="flex justify-end pt-2">
            <AppButton
              type="submit"
              :loading="guardando"
            >
              {{ guardando ? 'Guardando…' : 'Guardar' }}
            </AppButton>
          </div>
        </form>
      </SectionCard>

      <AutoconocimientoPanel />
    </div>
  </AppShell>
</template>
