<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppShell from '../../components/AppShell.vue'
import AppButton from '../../components/AppButton.vue'
import EmptyState from '../../components/EmptyState.vue'
import ErrorState from '../../components/ErrorState.vue'
import SkeletonBlock from '../../components/SkeletonBlock.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import ReporteCabecera from '../../components/ReporteCabecera.vue'
import { getMyEmpresa, type Empresa } from '../../api/empresas'
import {
  getCalendarizacionEmpresa,
  type CalendarizacionEmpresa,
  type EstadoSesionCalendario,
} from '../../api/negocio'
import { useCarga } from '../../lib/useCarga'

// Calendarización mensual de las sesiones de la empresa, pensada para llevarla a la gerencia.
// Solo muestra quién, cuándo y en qué estado: el contenido de las sesiones es del coachee.

const ESTADOS: Record<EstadoSesionCalendario, { label: string; tone: 'sage' | 'bronze' | 'danger' | 'neutral' }> = {
  realizada: { label: 'Realizada', tone: 'sage' },
  confirmada: { label: 'Confirmada', tone: 'sage' },
  por_confirmar: { label: 'Por confirmar', tone: 'bronze' },
  no_asistio: { label: 'No asistió', tone: 'danger' },
}
const ORDEN_RESUMEN: EstadoSesionCalendario[] = ['realizada', 'confirmada', 'por_confirmar', 'no_asistio']

const hoy = new Date()
const primerDia = ref(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
const mes = computed(
  () => `${primerDia.value.getFullYear()}-${String(primerDia.value.getMonth() + 1).padStart(2, '0')}`,
)
const mesLabel = computed(() => primerDia.value.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }))

const empresa = ref<Empresa | null>(null)
const calendario = ref<CalendarizacionEmpresa | null>(null)
const { loading, error, recargar } = useCarga(async () => {
  const pedido = mes.value
  const [datos, emp] = await Promise.all([
    getCalendarizacionEmpresa(pedido),
    empresa.value ? Promise.resolve(empresa.value) : getMyEmpresa().catch(() => null),
  ])
  empresa.value = emp
  // Si se cambió de mes mientras cargaba, esta respuesta ya no corresponde.
  if (pedido === mes.value) calendario.value = datos
})
onMounted(recargar)

function cambiarMes(delta: number) {
  primerDia.value = new Date(primerDia.value.getFullYear(), primerDia.value.getMonth() + delta, 1)
  void recargar()
}

function fechaLarga(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })
}
function hora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
}
function claveDia(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CL')
}

// Agrupadas por día, en orden cronológico (el backend ya las entrega ordenadas).
const dias = computed(() => {
  const grupos = new Map<string, { titulo: string; sesiones: CalendarizacionEmpresa['sesiones'] }>()
  for (const s of calendario.value?.sesiones ?? []) {
    const clave = claveDia(s.fechaHora)
    const grupo = grupos.get(clave) ?? { titulo: fechaLarga(s.fechaHora), sesiones: [] }
    grupo.sesiones.push(s)
    grupos.set(clave, grupo)
  }
  return [...grupos.values()]
})
</script>

<template>
  <AppShell>
    <ReporteCabecera
      titulo="Calendario de sesiones"
      :empresa="empresa?.nombre"
    />

    <div class="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <h2 class="text-sm font-medium first-letter:uppercase">
        {{ mesLabel }}
      </h2>
      <div class="flex gap-2">
        <AppButton
          variant="secondary"
          size="sm"
          aria-label="Mes anterior"
          @click="cambiarMes(-1)"
        >
          ←
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          aria-label="Mes siguiente"
          @click="cambiarMes(1)"
        >
          →
        </AppButton>
      </div>
    </div>
    <p class="mb-4 hidden text-sm font-medium first-letter:uppercase print:block">
      {{ mesLabel }}
    </p>

    <SkeletonBlock v-if="loading" />
    <ErrorState
      v-else-if="error"
      :description="error"
      @retry="recargar"
    />
    <EmptyState
      v-else-if="!calendario || calendario.totales.total === 0"
      icon="sesiones"
      title="Sin sesiones este mes"
      description="Cuando haya sesiones agendadas o realizadas en el mes, aparecen acá."
    />
    <template v-else>
      <ul
        class="mb-5 flex flex-wrap gap-2"
        aria-label="Resumen del mes"
      >
        <li class="rounded-full bg-[var(--color-parchment)] px-3 py-1 text-xs font-medium">
          Total: {{ calendario.totales.total }}
        </li>
        <li
          v-for="e in ORDEN_RESUMEN"
          :key="e"
        >
          <StatusBadge
            v-if="calendario.totales[e] > 0"
            :tone="ESTADOS[e].tone"
          >
            {{ ESTADOS[e].label }}: {{ calendario.totales[e] }}
          </StatusBadge>
        </li>
      </ul>

      <section
        v-for="d in dias"
        :key="d.titulo"
        class="mb-4 break-inside-avoid rounded-2xl border border-[var(--color-line)] bg-white p-4"
      >
        <h3 class="mb-2 text-sm font-medium first-letter:uppercase">
          {{ d.titulo }}
        </h3>
        <ul class="space-y-1.5 text-sm">
          <li
            v-for="s in d.sesiones"
            :key="s.sesionId"
            class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-line)]/60 px-3 py-2"
          >
            <span>
              <span class="cifra mr-2 text-[var(--color-muted)]">{{ hora(s.fechaHora) }}</span>
              {{ s.coacheeNombre }}
            </span>
            <StatusBadge :tone="ESTADOS[s.estado].tone">
              {{ ESTADOS[s.estado].label }}
            </StatusBadge>
          </li>
        </ul>
      </section>
    </template>
  </AppShell>
</template>
