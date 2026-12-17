<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { getAutoconocimientoDeCoachee, type SeccionAutoconocimientoVista } from '../../../api/autoconocimiento'
import { getCheckinsDeCoachee, type CheckinsParaCoach } from '../../../api/checkins'
import { getCoachee, obtenerUrlFotoDeCoachee, type Coachee } from '../../../api/coachees'
import ConsentimientoInformado from '../../../components/ConsentimientoInformado.vue'
import SkeletonBlock from '../../../components/SkeletonBlock.vue'
import DocumentosCoacheePanel from '../../../components/DocumentosCoacheePanel.vue'
import PrivacidadPanel from '../../../components/PrivacidadPanel.vue'
import { iniciales } from '../../../lib/avatar'
import { SECCIONES_AUTOCONOCIMIENTO } from '../../../lib/autoconocimiento'
import { useRouter } from 'vue-router'

const props = defineProps<{ coacheeId: string }>()
const router = useRouter()

const coachee = ref<Coachee | null>(null)
const loading = ref(true)
const fotoUrl = ref<string | null>(null)
// null = no se pudo cargar (secundario: el resto del perfil se muestra igual).
const autoconocimiento = ref<SeccionAutoconocimientoVista[] | null>([])
const seccionesCompartidas = computed(() =>
  SECCIONES_AUTOCONOCIMIENTO.flatMap((def) => {
    const seccion = autoconocimiento.value?.find((s) => s.seccion === def.key)
    return seccion ? [{ def, seccion }] : []
  }),
)

// null = no se pudo cargar (secundario). `compartido:false` = el coachee no lo ha compartido.
const checkins = ref<CheckinsParaCoach | null>(null)

const formatoCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })

async function load() {
  loading.value = true
  coachee.value = await getCoachee(props.coacheeId)
  // Solo se pide la foto si el coachee activó el interruptor — nunca antes (ver
  // coachees.controller.ts:114-133, la ruta existe igual, pero el frontend decide si llamarla).
  fotoUrl.value = coachee.value.compartirPerfilConCoach
    ? await obtenerUrlFotoDeCoachee(props.coacheeId)
    : null
  autoconocimiento.value = await getAutoconocimientoDeCoachee(props.coacheeId).catch(() => null)
  checkins.value = await getCheckinsDeCoachee(props.coacheeId).catch(() => null)
  loading.value = false
}

onMounted(load)
watch(() => props.coacheeId, load)

function onConsentimientoActualizado(actualizado: { consentimientoInformado: boolean; consentimientoFecha: string | null }) {
  if (!coachee.value) return
  coachee.value = { ...coachee.value, ...actualizado }
}
</script>

<template>
  <SkeletonBlock v-if="loading" />
  <div
    v-else-if="coachee"
    class="items-start lg:grid lg:grid-cols-12 lg:gap-6"
  >
    <!-- Columna izquierda: un solo panel, sin "carditis" — antes eran 2 tarjetas
         separadas (Datos del proceso / Perfil personal) con su propio borde cada una. -->
    <div class="rounded-2xl border border-[var(--color-line)] bg-white p-6 text-sm lg:col-span-8">
      <h2 class="mb-4 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
        Datos del proceso
      </h2>

      <div class="mb-5 border-l-4 border-[var(--color-saltup)] py-1.5 pl-4">
        <p class="mb-1 cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
          Objetivo del proceso
        </p>
        <p class="text-base font-semibold text-[var(--color-ink)]">
          «{{ coachee.objetivoProceso ?? 'Sin objetivo definido todavía.' }}»
        </p>
      </div>

      <dl class="grid grid-cols-2 gap-4 border-y border-[var(--color-line)] py-4 md:grid-cols-4">
        <div>
          <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
            Empresa
          </dt>
          <dd class="text-sm font-semibold text-[var(--color-ink)]">
            {{ coachee.empresa?.nombre ?? 'Independiente' }}
          </dd>
        </div>
        <div>
          <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
            Cargo
          </dt>
          <dd class="text-sm font-semibold text-[var(--color-ink)]">
            {{ coachee.cargo ?? '—' }}
          </dd>
        </div>
        <div>
          <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
            Área / gerencia
          </dt>
          <dd class="text-sm font-semibold text-[var(--color-ink)]">
            {{ coachee.areaGerencia ?? '—' }}
          </dd>
        </div>
        <div>
          <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
            Jefe directo
          </dt>
          <dd class="text-sm font-semibold text-[var(--color-ink)]">
            {{ coachee.jefeDirecto ?? '—' }}
          </dd>
        </div>
        <div>
          <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
            Tarifa acordada
          </dt>
          <dd class="cifra text-sm font-semibold text-[var(--color-sage)]">
            {{ coachee.tarifaPropia != null ? formatoCLP.format(coachee.tarifaPropia) : '—' }}
          </dd>
        </div>
      </dl>

      <div
        v-if="checkins"
        class="mt-5 border-t border-[var(--color-line)] pt-5"
      >
        <h2 class="mb-2 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
          Cómo se ha sentido
        </h2>
        <p
          v-if="!checkins.compartido"
          class="text-sm text-[var(--color-muted)]"
        >
          Este coachee no ha compartido sus check-ins semanales contigo.
        </p>
        <p
          v-else-if="checkins.historial.length === 0"
          class="text-sm text-[var(--color-muted)]"
        >
          Compartió sus check-ins, pero aún no ha registrado ninguno.
        </p>
        <template v-else>
          <p class="text-sm">
            Últimas {{ checkins.historial.length }} semanas (de 1 a 10):
          </p>
          <ul
            class="mt-2 flex flex-wrap gap-1.5"
            aria-label="Check-ins semanales del coachee"
          >
            <li
              v-for="c in checkins.historial"
              :key="c.id"
              class="cifra rounded-lg border border-[var(--color-line)] px-2.5 py-1 text-sm font-semibold"
              :title="new Date(c.createdAt).toLocaleDateString('es-CL')"
            >
              {{ c.valor }}
            </li>
          </ul>
        </template>
      </div>

      <div class="mt-5 border-t border-[var(--color-line)] pt-5">
        <h2 class="mb-3 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
          Perfil personal
        </h2>
        <template v-if="coachee.compartirPerfilConCoach">
          <div class="flex items-start gap-3">
            <img
              v-if="fotoUrl"
              :src="fotoUrl"
              alt=""
              class="h-12 w-12 shrink-0 rounded-full object-cover"
            >
            <div
              v-else
              class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)]"
            >
              {{ iniciales(coachee.nombre) }}
            </div>
            <p
              v-if="coachee.bio"
              class="flex-1 text-[var(--color-ink)]/80"
            >
              {{ coachee.bio }}
            </p>
            <p
              v-else
              class="flex-1 italic text-[var(--color-muted)]"
            >
              {{ coachee.nombre.split(' ')[0] }} todavía no escribió una presentación.
            </p>
          </div>
        </template>
        <p
          v-else
          class="italic text-[var(--color-muted)]"
        >
          Este coachee no ha compartido su perfil personal contigo.
        </p>
      </div>

      <div class="mt-5 border-t border-[var(--color-line)] pt-5">
        <h2 class="mb-1 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
          Autoconocimiento
        </h2>
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Solo las secciones que {{ coachee.nombre.split(' ')[0] }} decidió compartir contigo.
        </p>
        <p
          v-if="autoconocimiento === null"
          class="italic text-[var(--color-danger)]"
        >
          No pudimos cargar esta sección. Recarga la página para reintentar.
        </p>
        <p
          v-else-if="seccionesCompartidas.length === 0"
          class="italic text-[var(--color-muted)]"
        >
          Todavía no comparte ninguna sección.
        </p>
        <dl
          v-else
          class="space-y-4"
        >
          <div
            v-for="{ def, seccion } in seccionesCompartidas"
            :key="def.key"
          >
            <dt class="font-semibold text-[var(--color-ink)]">
              {{ def.titulo }}
            </dt>
            <dd
              v-if="def.columnas"
              class="mt-1 grid gap-3 sm:grid-cols-2"
            >
              <div>
                <p class="text-xs text-[var(--color-muted)]">
                  {{ def.columnas[0] }}
                </p>
                <p class="whitespace-pre-line text-[var(--color-ink)]/80">
                  {{ seccion.contenido || '—' }}
                </p>
              </div>
              <div>
                <p class="text-xs text-[var(--color-muted)]">
                  {{ def.columnas[1] }}
                </p>
                <p class="whitespace-pre-line text-[var(--color-ink)]/80">
                  {{ seccion.complemento || '—' }}
                </p>
              </div>
            </dd>
            <dd
              v-else
              class="mt-1 whitespace-pre-line text-[var(--color-ink)]/80"
            >
              {{ seccion.contenido }}
            </dd>
          </div>
        </dl>
      </div>

      <div class="mt-6 border-t border-[var(--color-line)] pt-5">
        <h2 class="mb-1 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
          Documentos del proceso
        </h2>
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Compartidos con el coachee y su empresa: lo que cualquiera de los tres suba, lo ven todos.
        </p>
        <DocumentosCoacheePanel :coachee-id="coachee.id" />
      </div>
    </div>

    <!-- Columna derecha -->
    <div class="mt-6 space-y-6 lg:col-span-4 lg:mt-0">
      <div class="rounded-2xl border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/5 p-5">
        <h2 class="mb-3 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-danger)]">
          Consentimiento Legal
        </h2>
        <!-- ConsentimientoInformado es un componente compartido (también vive en
             ContratosTab.vue, en un layout de lista compacta) — se despoja su propia
             tarjeta/borde acá para que se integre en este panel, sin tocar su script ni su
             template (evita romper la otra vista que lo usa). -->
        <div class="[&>div]:rounded-none [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
          <ConsentimientoInformado
            :coachee-id="coachee.id"
            :informado="coachee.consentimientoInformado"
            :fecha="coachee.consentimientoFecha"
            @actualizado="onConsentimientoActualizado"
          />
        </div>
      </div>

      <div class="rounded-2xl border border-[var(--color-line)] bg-white p-5">
        <h2 class="mb-3 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
          Canales de Notificación
        </h2>
        <dl class="space-y-3 text-sm">
          <div>
            <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
              Correo principal
            </dt>
            <dd class="cifra font-semibold text-[var(--color-ink)]">
              {{ coachee.emailContacto ?? coachee.user?.email ?? '—' }}
            </dd>
          </div>
          <div>
            <dt class="cifra text-xs font-semibold uppercase text-[var(--color-muted)]">
              Teléfono / SMS
            </dt>
            <dd
              class="text-[var(--color-ink)]"
              :class="coachee.telefono ? 'font-semibold' : 'italic text-[var(--color-muted)]'"
            >
              {{ coachee.telefono ?? 'No registrado por el coachee' }}
            </dd>
          </div>
        </dl>
        <p class="mt-4 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-muted)]">
          Datos sincronizados desde la cuenta del coachee (solo lectura).
        </p>
      </div>

      <div class="rounded-2xl border border-[var(--color-line)] bg-white p-5">
        <h2 class="mb-3 font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-ink)]">
          Privacidad y datos personales
        </h2>
        <PrivacidadPanel
          modo="coach"
          :coachee-id="props.coacheeId"
          :coachee-nombre="coachee.nombre"
          @suprimido="router.push('/coach/coachees')"
        />
      </div>
    </div>
  </div>
</template>
