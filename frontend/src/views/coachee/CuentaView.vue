<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppShell from '../../components/AppShell.vue'
import SectionCard from '../../components/SectionCard.vue'
import SkeletonBlock from '../../components/SkeletonBlock.vue'
import ErrorState from '../../components/ErrorState.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { useCarga } from '../../lib/useCarga'
import TabBar from '../../components/TabBar.vue'
import DocumentosCoacheePanel from '../../components/DocumentosCoacheePanel.vue'
import AppButton from '../../components/AppButton.vue'
import PrivacidadPanel from '../../components/PrivacidadPanel.vue'
import {
  aceptarMiConsentimiento,
  aceptarMisDatosSensibles,
  getMyCoachee,
  revocarMisDatosSensibles,
  type Coachee,
} from '../../api/coachees'
import {
  getMisDocumentosLegales,
  descargarMiAcuerdo,
  verMiAcuerdo,
  type MisDocumentosLegales,
  type TipoDocumentoLegal,
} from '../../api/legal'
import { getMiInversion, type MiInversion, type PeriodoComercial } from '../../api/negocio'
import { estadoVisual, ESTADO_VISUAL_LABEL, type EstadoVisualDocumento } from '../../lib/legalFormat'
import { ApiError } from '../../api/client'
import { confirmDialog, notifyError, notifySuccess } from '../../lib/notify'

const coachee = ref<Coachee | null>(null)
const documentos = ref<MisDocumentosLegales | null>(null)

async function cargarDocumentos() {
  documentos.value = await getMisDocumentosLegales()
}

const aceptandoConsentimiento = ref(false)
async function aceptarConsentimiento() {
  aceptandoConsentimiento.value = true
  try {
    coachee.value = await aceptarMiConsentimiento()
    await notifySuccess('Consentimiento registrado', 'Gracias — tu coach ya puede acompañarte en el proceso.')
  } catch (err) {
    await notifyError('No se pudo registrar', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  } finally {
    aceptandoConsentimiento.value = false
  }
}

const guardandoSensibles = ref(false)
async function cambiarConsentimientoSensibles(otorgar: boolean) {
  if (!otorgar) {
    const ok = await confirmDialog({
      title: '¿Revocar el consentimiento?',
      text: 'Dejarás de poder usar el diario de reflexión y los tests de estilo. Lo que ya guardaste se conserva hasta que pidas eliminar tus datos.',
      confirmText: 'Revocar',
      danger: true,
    })
    if (!ok) return
  }
  guardandoSensibles.value = true
  try {
    coachee.value = otorgar ? await aceptarMisDatosSensibles() : await revocarMisDatosSensibles()
    await notifySuccess(otorgar ? 'Consentimiento registrado' : 'Consentimiento revocado')
  } catch (err) {
    await notifyError('No se pudo guardar', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  } finally {
    guardandoSensibles.value = false
  }
}

const { loading, error, recargar } = useCarga(async () => {
  coachee.value = await getMyCoachee()
  await cargarDocumentos()
  if (!coachee.value.empresaId) {
    await cargarInversion()
  }
})
onMounted(recargar)

const TONO_DOCUMENTO: Record<EstadoVisualDocumento, 'sage' | 'danger' | 'bronze'> = {
  firmado: 'sage',
  pendiente: 'danger',
  vencido: 'bronze',
}

const LABEL_DOCUMENTO: Record<TipoDocumentoLegal, string> = {
  contrato: 'Contrato',
  nda: 'NDA',
  carta_invitacion: 'Carta de invitación',
}

async function ver(tipo: TipoDocumentoLegal, label: string) {
  try {
    await verMiAcuerdo(tipo, `${label}.pdf`)
  } catch (err) {
    await notifyError('No se pudo abrir', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  }
}

async function descargar(tipo: TipoDocumentoLegal, label: string) {
  try {
    await descargarMiAcuerdo(tipo, `${label}.pdf`)
  } catch (err) {
    await notifyError('No se pudo descargar', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  }
}

// --- Mi inversión (solo independientes) ---

const PERIODOS: Array<{ key: PeriodoComercial; label: string; icon: string }> = [
  { key: 'mes', label: 'Mes actual', icon: 'sesiones' },
  { key: 'semestre', label: 'Semestre actual', icon: 'progreso' },
  { key: 'anio', label: 'Año actual', icon: 'negocio' },
]
const periodo = ref<PeriodoComercial>('mes')
const inversion = ref<MiInversion | null>(null)
const loadingInversion = ref(true)
const errorInversion = ref(false)

// "Mi inversión" es secundaria: si falla, el resto de la cuenta se sigue mostrando y esa
// tarjeta ofrece su propio "Reintentar".
async function cargarInversion() {
  loadingInversion.value = true
  errorInversion.value = false
  try {
    inversion.value = await getMiInversion(periodo.value)
  } catch {
    errorInversion.value = true
  } finally {
    loadingInversion.value = false
  }
}

async function cambiarPeriodo(p: PeriodoComercial) {
  periodo.value = p
  await cargarInversion()
}

const formatoCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })
</script>

<template>
  <AppShell>
    <h1 class="mb-1 font-[family-name:var(--font-heading)] text-xl font-semibold">
      Mi cuenta
    </h1>
    <p class="mb-4 text-sm text-[var(--color-muted)]">
      Tus consentimientos, documentos y privacidad y, si aplica, cuánto has generado en el período.
      <RouterLink
        :to="{ name: 'guia-coachee' }"
        class="ml-1 text-[var(--color-saltup-ink)] hover:underline"
      >
        Ver la guía de la plataforma
      </RouterLink>
    </p>

    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <div
      v-else-if="coachee && documentos"
      class="space-y-4"
    >
      <div class="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard
          title="Consentimiento informado"
          icon="consentimiento"
        >
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge :tone="coachee.consentimientoInformado ? 'sage' : 'danger'">
              {{ coachee.consentimientoInformado ? 'Firmado' : 'Pendiente' }}
            </StatusBadge>
            <span
              v-if="coachee.consentimientoInformado && coachee.consentimientoFecha"
              class="text-xs text-[var(--color-muted)]"
            >
              el {{ new Date(coachee.consentimientoFecha).toLocaleDateString('es-CL') }}
            </span>
          </div>
          <p class="mt-2 text-xs text-[var(--color-muted)]">
            <template v-if="coachee.consentimientoInformado">
              Registraste tu consentimiento para el proceso de coaching.
            </template>
            <template v-else>
              Puedes confirmarlo aquí mismo, o con el enlace que tu coach te envía por correo.
            </template>
          </p>
          <div
            v-if="!coachee.consentimientoInformado"
            class="mt-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-parchment)]/40 p-4 text-xs text-[var(--color-ink)]/70"
          >
            <p class="mb-2">
              Al aceptar, confirmas que:
            </p>
            <ul class="list-disc space-y-1 pl-4">
              <li>Participas voluntariamente del proceso de coaching.</li>
              <li>Autorizas el tratamiento de tus datos personales para ese fin (tus notas privadas de sesión nunca son visibles para tu coach ni tu empresa; tu empresa solo accede a datos agregados del proceso).</li>
              <li>Puedes revocar este consentimiento en cualquier momento contactando a tu coach.</li>
            </ul>
            <AppButton
              class="mt-4"
              :loading="aceptandoConsentimiento"
              @click="aceptarConsentimiento"
            >
              Acepto el consentimiento informado
            </AppButton>
          </div>
        </SectionCard>

        <SectionCard
          title="Datos sensibles"
          icon="candado"
        >
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge :tone="coachee.consentimientoSensibles ? 'sage' : 'bronze'">
              {{ coachee.consentimientoSensibles ? 'Autorizado' : 'Sin autorizar' }}
            </StatusBadge>
            <span
              v-if="coachee.consentimientoSensibles && coachee.consentimientoSensiblesFecha"
              class="text-xs text-[var(--color-muted)]"
            >
              el {{ new Date(coachee.consentimientoSensiblesFecha).toLocaleDateString('es-CL') }}
            </span>
          </div>
          <div class="mt-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-parchment)]/40 p-4 text-xs text-[var(--color-ink)]/70">
            <p>
              Tu diario y los tests de estilo guardan información personal delicada. La ley la protege de
              forma especial, por eso necesitamos tu autorización. Es voluntaria.
            </p>
            <details class="mt-2">
              <summary class="cursor-pointer font-medium text-[var(--color-sage)]">
                Qué implica
              </summary>
              <p class="mt-2">
                Incluye tus reflexiones del diario (emociones, vida personal) y los resultados de tests de
                estilo (perfil psicológico).
              </p>
              <ul class="mt-2 list-disc space-y-1 pl-4">
                <li>Las reflexiones de tu diario solo las ves tú. Los resultados de los tests de estilo los ve tu coach para acompañarte. Tu empresa no accede a ninguno de los dos.</li>
                <li>Sin esta autorización el resto de la plataforma funciona igual.</li>
                <li>Puedes revocarla cuando quieras desde aquí, y pedir la eliminación de lo guardado en "Mis datos y privacidad".</li>
              </ul>
            </details>
            <AppButton
              v-if="!coachee.consentimientoSensibles"
              class="mt-4"
              :loading="guardandoSensibles"
              @click="cambiarConsentimientoSensibles(true)"
            >
              Autorizo el tratamiento de mis datos sensibles
            </AppButton>
            <AppButton
              v-else
              class="mt-4"
              variant="secondary"
              :loading="guardandoSensibles"
              @click="cambiarConsentimientoSensibles(false)"
            >
              Revocar autorización
            </AppButton>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Documentos de mi proceso"
        icon="documento"
      >
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Evaluaciones de desempeño, descriptor de cargo… Lo que subas aquí lo ven tu coach y
          tu empresa, y lo que ellos suban lo ves tú — así nadie tiene que volver a cargarlo.
        </p>
        <DocumentosCoacheePanel />
      </SectionCard>

      <SectionCard
        title="Mis documentos"
        icon="certificado"
      >
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          {{ documentos.alcance === 'empresa'
            ? 'Este es el contrato entre tu empresa y tu coach.'
            : 'Tu contrato personal con tu coach.' }}
        </p>
        <div class="grid gap-3 sm:grid-cols-3">
          <div
            v-for="(doc, tipo) in {
              contrato: documentos.contrato,
              nda: documentos.nda,
              carta_invitacion: documentos.cartaInvitacion,
            }"
            :key="tipo"
            class="rounded-xl border border-[var(--color-line)] p-3 text-sm"
          >
            <div class="mb-2 flex items-center justify-between">
              <span class="font-medium">{{ LABEL_DOCUMENTO[tipo] }}</span>
              <StatusBadge :tone="TONO_DOCUMENTO[estadoVisual(doc)]">
                {{ ESTADO_VISUAL_LABEL[estadoVisual(doc)] }}
              </StatusBadge>
            </div>
            <p
              v-if="doc.fecha"
              class="text-xs text-[var(--color-muted)]"
            >
              Fecha: {{ new Date(`${doc.fecha}T00:00:00`).toLocaleDateString('es-CL') }}
            </p>
            <p
              v-if="doc.vigencia"
              class="text-xs text-[var(--color-muted)]"
            >
              Vigencia: {{ new Date(`${doc.vigencia}T00:00:00`).toLocaleDateString('es-CL') }}
            </p>
            <div
              v-if="doc.tieneArchivo"
              class="mt-2 flex items-center gap-4"
            >
              <button
                type="button"
                class="inline-flex min-h-11 items-center text-xs text-[var(--color-saltup-ink)] hover:underline sm:min-h-0"
                @click="ver(tipo, LABEL_DOCUMENTO[tipo])"
              >
                Ver
              </button>
              <button
                type="button"
                class="inline-flex min-h-11 items-center text-xs text-[var(--color-saltup-ink)] hover:underline sm:min-h-0"
                @click="descargar(tipo, LABEL_DOCUMENTO[tipo])"
              >
                Descargar
              </button>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Mis datos y privacidad"
        icon="legal"
      >
        <PrivacidadPanel modo="titular" />
      </SectionCard>

      <SectionCard
        v-if="!coachee.empresaId"
        title="Mi inversión"
        icon="negocio"
      >
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Lo que has generado en el período, según tus sesiones realizadas — no es un estado de
          pago.
        </p>
        <TabBar
          class="mb-4"
          :tabs="PERIODOS"
          :model-value="periodo"
          @update:model-value="cambiarPeriodo"
        />
        <SkeletonBlock v-if="loadingInversion" />
        <ErrorState
          v-else-if="errorInversion"
          title="No pudimos cargar tu inversión"
          @retry="cargarInversion"
        />
        <div
          v-else-if="inversion"
          class="grid grid-cols-2 gap-3 sm:grid-cols-3"
        >
          <div>
            <p class="text-xs text-[var(--color-muted)]">
              Horas realizadas
            </p>
            <p class="cifra text-xl font-semibold">
              {{ inversion.horasRealizadas }}
            </p>
          </div>
          <p
            v-if="inversion.montoDelPeriodo === 0 && inversion.montoProyectado === 0"
            class="col-span-1 self-center text-sm text-[var(--color-muted)] sm:col-span-2"
          >
            Sin monto en este período.
          </p>
          <div v-if="inversion.montoDelPeriodo !== 0 || inversion.montoProyectado !== 0">
            <p class="text-xs text-[var(--color-muted)]">
              Monto del período
            </p>
            <p class="cifra text-xl text-[var(--color-sage)]">
              {{ formatoCLP.format(inversion.montoDelPeriodo) }}
            </p>
          </div>
          <div v-if="inversion.montoDelPeriodo !== 0 || inversion.montoProyectado !== 0">
            <p class="text-xs text-[var(--color-muted)]">
              Proyectado
            </p>
            <p class="cifra text-xl text-[var(--color-bronze)]">
              {{ formatoCLP.format(inversion.montoProyectado) }}
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  </AppShell>
</template>
