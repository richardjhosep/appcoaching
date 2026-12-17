<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { PerfilCoach } from '../api/perfilCoach'
import { obtenerUrlFoto, descargarCv, descargarCertificacion } from '../api/perfilCoach'
import { iniciales } from '../lib/avatar'
import { formatoPeriodo } from '../lib/experienciaCoach'
import SectionCard from './SectionCard.vue'
import NavIcon from './NavIcon.vue'
import ExperienciaLogo from './ExperienciaLogo.vue'

const props = defineProps<{ perfil: PerfilCoach }>()

// Bloque de solo lectura, montado igual desde empresa y coachee — la única diferencia entre
// ambas vistas es el título de la página que lo envuelve.
const fotoUrl = ref<string | null>(null)

async function cargarFoto() {
  fotoUrl.value = props.perfil.fotoPath ? await obtenerUrlFoto() : null
}
onMounted(cargarFoto)
watch(() => props.perfil.fotoPath, cargarFoto)

// Enlaces de contacto: una lista en vez de siete <a> repetidos. `externo` abre en otra pestaña.
const contactos = computed(() =>
  [
    { key: 'linkedin', icon: 'linkedin', label: 'LinkedIn', href: props.perfil.linkedinUrl, externo: true },
    { key: 'web', icon: 'sitio-web', label: 'Sitio web', href: props.perfil.sitioWeb, externo: true },
    { key: 'instagram', icon: 'instagram', label: 'Instagram', href: props.perfil.instagramUrl, externo: true },
    { key: 'facebook', icon: 'facebook', label: 'Facebook', href: props.perfil.facebookUrl, externo: true },
    { key: 'youtube', icon: 'youtube', label: 'YouTube', href: props.perfil.youtubeUrl, externo: true },
    {
      key: 'correo', icon: 'correo', label: props.perfil.emailContacto ?? '',
      href: props.perfil.emailContacto ? `mailto:${props.perfil.emailContacto}` : null, externo: false,
    },
    {
      key: 'telefono', icon: 'telefono', label: props.perfil.telefono ?? '',
      href: props.perfil.telefono ? `tel:${props.perfil.telefono}` : null, externo: false,
    },
  ].filter((c): c is typeof c & { href: string } => !!c.href),
)

// Experiencia: las primeras 4 a la vista; el resto se despliega.
const VISIBLES = 4
const verTodas = ref(false)
const experienciasVisibles = computed(() =>
  verTodas.value ? (props.perfil.experiencias ?? []) : (props.perfil.experiencias ?? []).slice(0, VISIBLES),
)

async function verCv() {
  await descargarCv(props.perfil.cvNombre ?? 'CV.pdf')
}

async function verCertificacion(id: string, nombre: string, archivoNombre: string | null) {
  await descargarCertificacion(id, archivoNombre ?? `${nombre}.pdf`)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Presentación: foto, nombre, bio y, al pie, cómo contactarlo. -->
    <SectionCard
      title="Sobre mí"
      icon="contacto"
    >
      <div class="mb-3 flex items-center gap-3">
        <img
          v-if="fotoUrl"
          :src="fotoUrl"
          alt=""
          class="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-[var(--color-amber)]/60"
        >
        <div
          v-else
          class="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-xl font-semibold text-[var(--color-on-primary)]"
        >
          {{ iniciales(perfil.nombre || 'Coach') }}
        </div>
        <div class="min-w-0">
          <p class="truncate font-[family-name:var(--font-display)] text-xl font-medium text-[var(--color-ink)]">
            {{ perfil.nombre || 'Tu coach' }}
          </p>
          <p
            v-if="perfil.titulo"
            class="truncate text-xs text-[var(--color-muted)]"
          >
            {{ perfil.titulo }}
          </p>
        </div>
      </div>
      <p
        v-if="perfil.bio"
        class="text-sm"
      >
        {{ perfil.bio }}
      </p>
      <p
        v-else
        class="text-sm text-[var(--color-muted)]"
      >
        Todavía no hay una presentación publicada.
      </p>

      <div
        v-if="contactos.length"
        class="mt-4 flex flex-wrap gap-2 border-t border-[var(--color-line)] pt-3"
        aria-label="Contacto directo"
      >
        <a
          v-for="c in contactos"
          :key="c.key"
          :href="c.href"
          :target="c.externo ? '_blank' : undefined"
          :rel="c.externo ? 'noopener noreferrer' : undefined"
          class="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs text-[var(--color-bronze)] hover:bg-[var(--color-parchment)]/60"
        >
          <NavIcon
            :name="c.icon"
            :size="14"
          />
          {{ c.label }}
          <NavIcon
            v-if="c.externo"
            name="enlace-externo"
            :size="11"
          />
        </a>
      </div>
    </SectionCard>

    <div class="grid items-start gap-4 lg:grid-cols-2">
      <SectionCard
        v-if="perfil.metodologia"
        title="Metodología"
        icon="lista"
      >
        <p class="text-sm">
          {{ perfil.metodologia }}
        </p>
      </SectionCard>

      <SectionCard
        title="Certificaciones y CV"
        icon="certificado"
      >
        <button
          v-if="perfil.cvPath"
          type="button"
          class="mb-3 flex items-center gap-2 rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs text-[var(--color-saltup-ink)] hover:bg-[var(--color-parchment)]/60"
          @click="verCv"
        >
          Descargar CV
        </button>
        <ul
          v-if="perfil.certificaciones && perfil.certificaciones.length > 0"
          class="space-y-2"
        >
          <li
            v-for="cert in perfil.certificaciones"
            :key="cert.id"
            class="flex items-start justify-between gap-2 rounded-lg border border-[var(--color-line)] p-2.5 text-sm"
          >
            <div class="min-w-0">
              <p class="truncate font-medium">
                {{ cert.nombre }}
              </p>
              <p
                v-if="cert.entidadEmisora"
                class="truncate text-xs text-[var(--color-muted)]"
              >
                {{ cert.entidadEmisora }}
              </p>
            </div>
            <button
              v-if="cert.archivoPath"
              type="button"
              class="shrink-0 text-xs text-[var(--color-saltup-ink)] hover:underline"
              @click="verCertificacion(cert.id, cert.nombre, cert.archivoNombre)"
            >
              Ver
            </button>
          </li>
        </ul>
        <p
          v-else
          class="text-sm text-[var(--color-muted)]"
        >
          Sin certificaciones registradas todavía.
        </p>
      </SectionCard>
    </div>

    <SectionCard
      v-if="perfil.experiencias && perfil.experiencias.length > 0"
      title="Experiencia"
      icon="negocio"
    >
      <ul class="grid grid-cols-1 gap-2 lg:grid-cols-2">
        <li
          v-for="exp in experienciasVisibles"
          :key="exp.id"
          class="flex min-w-0 items-start gap-3 rounded-lg border border-[var(--color-line)] p-2.5 text-sm"
        >
          <ExperienciaLogo
            :experiencia-id="exp.id"
            :tiene-logo="!!exp.logoPath"
            :empresa="exp.empresa"
          />
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium">
              {{ exp.cargo ? `${exp.cargo} · ${exp.empresa}` : exp.empresa }}
            </p>
            <p class="text-xs text-[var(--color-muted)]">
              {{ formatoPeriodo(exp.fechaInicio, exp.fechaFin) }}
            </p>
            <p
              v-if="exp.descripcion"
              class="mt-1 line-clamp-2 text-xs text-[var(--color-ink)]/70"
            >
              {{ exp.descripcion }}
            </p>
          </div>
        </li>
      </ul>
      <button
        v-if="perfil.experiencias.length > VISIBLES"
        type="button"
        class="mt-3 text-xs font-medium text-[var(--color-sage)] hover:underline"
        @click="verTodas = !verTodas"
      >
        {{ verTodas ? 'Ver menos' : `Ver todas (${perfil.experiencias.length})` }}
      </button>
    </SectionCard>
  </div>
</template>
