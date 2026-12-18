<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import * as XLSX from 'xlsx'
import { getResumenNegocio, getAlertas, getAvancePorArea, getComparativo, type ResumenNegocio, type Alertas, type AvancePorArea, type ComparativoYCapacidad } from '../../../api/negocio'
import { updateEmpresa } from '../../../api/empresas'
import { getUfHoy } from '../../../api/indicadores'
import { ApiError } from '../../../api/client'
import NavIcon from '../../../components/NavIcon.vue'
import StatusBadge from '../../../components/StatusBadge.vue'
import SkeletonBlock from '../../../components/SkeletonBlock.vue'
import MonedaToggle from '../../../components/MonedaToggle.vue'
import PortadaShell from '../../../components/PortadaShell.vue'
import Pagination from '../../../components/Pagination.vue'
import { formatMonto, type Moneda } from '../../../lib/moneda'

const router = useRouter()

const loading = ref(true)
const hayDestinoAcciones = ref(false)
const resumen = ref<ResumenNegocio | null>(null)
const alertas = ref<Alertas | null>(null)
const avancePorArea = ref<AvancePorArea[]>([])
const error = ref<string | null>(null)
// Mes anterior: un extra para dar contexto a los números; si falla, simplemente no se muestra.
const comparativo = ref<ComparativoYCapacidad | null>(null)

// Todo lo que se muestra acá vive en CLP (el backend ya convirtió cualquier tarifa en
// UF antes de sumar nada) — este selector es puramente de visualización.
const moneda = ref<Moneda>('clp')
const valorUf = ref<number | null>(null)
const fechaUf = ref<string | null>(null)
const ufDesactualizada = ref(false)
const errorUf = ref<string | null>(null)
function monto(clp: number): string {
  return formatMonto(clp, moneda.value, valorUf.value ?? 0)
}

const maxAvance = computed(() => Math.max(100, ...avancePorArea.value.map((a) => a.avancePromedio)))

// --- Tope de largo: ninguna lista crece con la cantidad de coachees. Al imprimir se muestra todo.
const TOPE_ALERTAS = 5
const TOPE_AREAS = 5
const CARTERA_POR_PAGINA = 10
const imprimiendo = ref(false)

interface ColumnaAlerta {
  key: string
  titulo: string
  icono: string
  color: string
  filas: { id: string; nombre: string; nota?: string }[]
}
const columnasAlerta = computed<ColumnaAlerta[]>(() => {
  const a = alertas.value
  if (!a) return []
  return [
    {
      key: 'ciclos',
      titulo: 'Ciclos por vencer',
      icono: 'auditoria',
      color: 'text-[var(--color-bronze)]',
      filas: a.ciclosPorVencer.map((c) => ({ id: c.coacheeId, nombre: c.nombre, nota: `(${c.sesionesRestantes} rest.)` })),
    },
    {
      key: 'logros',
      titulo: 'Sin logros recientes',
      icono: 'progreso',
      color: 'text-[var(--color-danger)]',
      filas: a.coacheesSinLogros.map((c) => ({ id: c.coacheeId, nombre: c.nombre })),
    },
    {
      key: 'sesion',
      titulo: 'Sin próxima sesión',
      icono: 'sesiones',
      color: 'text-[var(--color-danger)]',
      filas: a.coacheesSinProximaSesion.map((c) => ({ id: c.coacheeId, nombre: c.nombre })),
    },
  ]
})
const todoAlDia = computed(() => columnasAlerta.value.every((c) => c.filas.length === 0))
const alertasExpandidas = ref<Record<string, boolean>>({})
function filasVisibles(col: ColumnaAlerta) {
  return alertasExpandidas.value[col.key] || imprimiendo.value ? col.filas : col.filas.slice(0, TOPE_ALERTAS)
}

const verTodasAreas = ref(false)
const areasVisibles = computed(() => {
  const ordenadas = [...avancePorArea.value].sort((a, b) => b.avancePromedio - a.avancePromedio)
  return verTodasAreas.value || imprimiendo.value ? ordenadas : ordenadas.slice(0, TOPE_AREAS)
})

const busquedaCartera = ref('')
const paginaCartera = ref(1)
watch(busquedaCartera, () => { paginaCartera.value = 1 })
const carteraFiltrada = computed(() => {
  const q = busquedaCartera.value.trim().toLowerCase()
  const todos = resumen.value?.carteraCoachees ?? []
  if (!q) return todos
  return todos.filter((c) => c.nombre.toLowerCase().includes(q) || (c.empresaNombre ?? 'independiente').toLowerCase().includes(q))
})
const carteraPagina = computed(() => {
  if (imprimiendo.value) return carteraFiltrada.value
  const desde = (paginaCartera.value - 1) * CARTERA_POR_PAGINA
  return carteraFiltrada.value.slice(desde, desde + CARTERA_POR_PAGINA)
})

async function load() {
  loading.value = true
  const [r, a, avp, cmp] = await Promise.all([
    getResumenNegocio(),
    getAlertas(),
    getAvancePorArea(),
    getComparativo().catch(() => null),
  ])
  comparativo.value = cmp
  resumen.value = r
  alertas.value = a
  avancePorArea.value = avp
  loading.value = false
}

onMounted(async () => {
  hayDestinoAcciones.value = document.getElementById('negocio-acciones') !== null
  await load()
  await getUfHoy()
    .then((v) => {
      valorUf.value = v.valorUf
      fechaUf.value = v.fecha
      ufDesactualizada.value = v.desactualizado
    })
    .catch(() => {
      errorUf.value = 'No se pudo obtener el valor UF — el selector de moneda queda solo en CLP.'
    })
})

async function togglePagada(empresaId: string, pagada: boolean) {
  try {
    await updateEmpresa(empresaId, { pagada })
    resumen.value = await getResumenNegocio()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo actualizar la empresa.'
  }
}

async function guardarHorasContratadas(empresaId: string, horas: number) {
  try {
    await updateEmpresa(empresaId, { horasContratadas: horas })
    resumen.value = await getResumenNegocio()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'No se pudo actualizar la empresa.'
  }
}

function irASeguimiento(coacheeId: string) {
  void router.push({ name: 'coach-coachee-detail', params: { coacheeId }, query: { tab: 'sesiones' } })
}

function verCoachee(coacheeId: string) {
  void router.push({ name: 'coach-coachee-detail', params: { coacheeId } })
}

async function imprimir() {
  // Los acordeones cerrados y las listas con tope no se imprimirían: se abre todo un momento.
  imprimiendo.value = true
  await nextTick()
  document.querySelectorAll<HTMLDetailsElement>('details[data-imprimible]').forEach((d) => { d.open = true })
  window.print()
  imprimiendo.value = false
}

function exportarExcel() {
  if (!resumen.value) return
  const libro = XLSX.utils.book_new()

  const filasEmpresa = resumen.value.porEmpresa.map((e) => ({
    Empresa: e.nombre,
    Pagada: e.pagada ? 'Sí' : 'No',
    'Horas contratadas': e.horasContratadas ?? '',
    'Horas consumidas': e.horasConsumidas,
    'Ingreso del período': e.ingresoDelPeriodo,
    'Ingreso proyectado': e.ingresoProyectado,
  }))
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasEmpresa), 'Cobros por empresa')

  // Una fila por coachee activo de la cartera — incluye a los de empresa y a los
  // independientes, tengan o no sesiones este mes.
  const filasCoachee = resumen.value.carteraCoachees.map((c) => ({
    Coachee: c.nombre,
    Empresa: c.empresaNombre ?? 'Independiente',
    'Pago empresa': c.empresaPagada === null ? '—' : c.empresaPagada ? 'Confirmado' : 'Pendiente',
    'Sesiones del proceso': c.totalSesiones ?? '',
    'Sesiones realizadas': c.sesionesRealizadas,
    'Horas del período': c.horasDelPeriodo,
    'Agendado del período': c.montoAgendadoDelPeriodo,
    'Ingreso confirmado': c.ingresoConfirmadoDelPeriodo,
  }))
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasCoachee), 'Cartera de coachees')

  XLSX.writeFile(libro, `reporte-negocio-${new Date().toISOString().slice(0, 10)}.xlsx`)
}
</script>

<template>
  <!-- Los botones viven en la fila de las pestañas (#negocio-acciones, en NegocioView). Si ese
       destino no existe, se quedan aquí mismo. -->
  <Teleport
    to="#negocio-acciones"
    defer
    :disabled="!hayDestinoAcciones"
  >
    <div class="flex items-center gap-2 print:hidden">
      <button
        class="rounded-lg border border-[var(--color-line)] px-3 py-2 text-xs hover:bg-[var(--color-parchment)]/50"
        @click="exportarExcel"
      >
        Exportar Excel
      </button>
      <button
        class="rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs text-[var(--color-on-primary)]"
        @click="imprimir"
      >
        Imprimir / PDF
      </button>
    </div>
  </Teleport>

  <MonedaToggle
    v-if="!errorUf"
    v-model="moneda"
    :valor-uf="valorUf"
    :fecha="fechaUf"
    :desactualizado="ufDesactualizada"
    class="mb-4 print:hidden"
  />

  <SkeletonBlock v-if="loading" />
  <div
    v-else-if="resumen"
    class="space-y-4"
  >
    <p
      v-if="error"
      class="text-sm text-[var(--color-danger)]"
    >
      {{ error }}
    </p>

    <PortadaShell etiqueta="Resumen del negocio">
      <div class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p class="text-sm text-white/75">
            Ingreso del período
          </p>
          <p class="cifra text-4xl font-semibold sm:text-5xl">
            {{ monto(resumen.ingresoDelPeriodoTotal) }}
          </p>
          <p
            v-if="comparativo && comparativo.ingresoMesAnterior > 0"
            class="mt-1 text-sm text-white/80"
          >
            <span
              v-if="comparativo.variacionIngresoPct !== null"
              class="font-semibold"
              :class="comparativo.variacionIngresoPct >= 0 ? 'text-white' : 'text-[var(--color-amber)]'"
            >
              {{ comparativo.variacionIngresoPct >= 0 ? '↑' : '↓' }} {{ Math.abs(comparativo.variacionIngresoPct) }}%
            </span>
            vs. {{ monto(comparativo.ingresoMesAnterior) }} del mes anterior
          </p>
          <p
            v-else-if="comparativo"
            class="mt-1 text-sm text-white/80"
          >
            Sin ingresos cobrados el mes anterior, no hay con qué comparar.
          </p>
          <p class="mt-1 text-sm text-white/80">
            Ingreso proyectado
            <span class="cifra font-semibold text-[var(--color-amber)]">{{ monto(resumen.ingresoProyectadoTotal) }}</span>
          </p>
        </div>
        <dl class="grid grid-cols-3 gap-4 border-t border-white/15 pt-4 text-center sm:gap-8 lg:border-0 lg:pt-0">
          <div>
            <dt class="text-xs text-white/75">
              Horas realizadas (mes)
            </dt>
            <dd class="cifra text-2xl font-semibold">
              {{ resumen.horasRealizadasTotal }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-white/75">
              Coachees activos
            </dt>
            <dd class="cifra text-2xl font-semibold">
              {{ resumen.coacheesActivos }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-white/75">
              Satisfacción promedio
            </dt>
            <dd class="cifra text-2xl font-semibold">
              {{ resumen.satisfaccionPromedio !== null ? resumen.satisfaccionPromedio : '—' }}
              <NavIcon
                v-if="resumen.satisfaccionPromedio !== null"
                name="estrella"
                :size="18"
                class="inline-block align-[-0.12em]"
                aria-label="de 5"
              />
            </dd>
          </div>
        </dl>
      </div>
    </PortadaShell>

    <div
      v-if="alertas"
      class="rounded-2xl border border-[var(--color-line)] bg-white p-4"
    >
      <h2 class="mb-3 text-sm font-medium">
        Alertas de seguimiento
      </h2>
      <p
        v-if="todoAlDia"
        class="text-sm text-[var(--color-muted)]"
      >
        <strong class="font-medium text-[var(--color-ink)]">Todo al día.</strong>
        Ningún coachee necesita seguimiento ahora.
      </p>
      <div
        v-else
        class="grid gap-3 sm:grid-cols-3"
      >
        <div
          v-for="col in columnasAlerta"
          :key="col.key"
          class="rounded-xl border border-[var(--color-line)] p-3"
        >
          <div
            class="mb-2 flex items-center gap-1.5 text-xs font-medium"
            :class="col.color"
          >
            <NavIcon
              :name="col.icono"
              :size="14"
            />
            {{ col.titulo }} ({{ col.filas.length }})
          </div>
          <p
            v-if="col.filas.length === 0"
            class="text-xs italic text-[var(--color-muted)]"
          >
            Sin pendientes.
          </p>
          <template v-else>
            <ul class="space-y-0.5">
              <li
                v-for="f in filasVisibles(col)"
                :key="f.id"
              >
                <button
                  type="button"
                  class="w-full rounded-lg px-2 py-1 text-left text-sm hover:bg-[var(--color-parchment)]/60"
                  @click="irASeguimiento(f.id)"
                >
                  {{ f.nombre }} <span
                    v-if="f.nota"
                    class="text-xs text-[var(--color-muted)]"
                  >{{ f.nota }}</span>
                </button>
              </li>
            </ul>
            <button
              v-if="col.filas.length > TOPE_ALERTAS"
              type="button"
              class="mt-1 px-2 text-xs font-medium text-[var(--color-forest)] hover:underline print:hidden"
              @click="alertasExpandidas[col.key] = !alertasExpandidas[col.key]"
            >
              {{ alertasExpandidas[col.key] ? 'Ver menos' : `Ver las ${col.filas.length - TOPE_ALERTAS} restantes` }}
            </button>
          </template>
        </div>
      </div>
    </div>

    <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
      <h2 class="mb-3 text-sm font-medium">
        Avance promedio por área/gerencia
      </h2>
      <p
        v-if="avancePorArea.length === 0"
        class="text-sm text-[var(--color-muted)]"
      >
        Todavía no hay autoevaluaciones registradas.
      </p>
      <template v-else>
        <div class="space-y-2">
          <div
            v-for="a in areasVisibles"
            :key="a.area"
            class="flex items-center gap-3"
          >
            <span class="w-32 shrink-0 text-xs">{{ a.area }}</span>
            <div class="h-4 flex-1 rounded-full bg-[var(--color-parchment)]">
              <div
                class="h-4 rounded-full bg-[var(--color-sage)]"
                :style="{ width: `${(a.avancePromedio / maxAvance) * 100}%` }"
              />
            </div>
            <span class="w-12 shrink-0 text-right cifra text-xs">{{ a.avancePromedio }}%</span>
          </div>
        </div>
        <button
          v-if="avancePorArea.length > TOPE_AREAS"
          type="button"
          class="mt-2 text-xs font-medium text-[var(--color-forest)] hover:underline print:hidden"
          @click="verTodasAreas = !verTodasAreas"
        >
          {{ verTodasAreas ? 'Ver menos' : `Ver las ${avancePorArea.length - TOPE_AREAS} restantes` }}
        </button>
      </template>
    </div>

    <details
      data-imprimible
      class="group rounded-2xl border border-[var(--color-line)] bg-white"
    >
      <summary class="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <h2 class="min-w-0 flex-1 text-sm font-medium">
          Horas contratadas vs. consumidas por empresa
        </h2>
        <span class="shrink-0 text-xs text-[var(--color-muted)]">
          {{ resumen.porEmpresa.length }} {{ resumen.porEmpresa.length === 1 ? 'empresa' : 'empresas' }}
          <span class="group-open:hidden">· Ver</span><span class="hidden group-open:inline">· Ocultar</span>
        </span>
      </summary>
      <div class="px-4 pb-4">
        <div class="data-table-wrap">
          <table class="data-table data-table--cards">
            <thead>
              <tr>
                <th scope="col">
                  Empresa
                </th>
                <th scope="col">
                  Pagada
                </th>
                <th scope="col">
                  Contratadas
                </th>
                <th scope="col">
                  Consumidas
                </th>
                <th scope="col">
                  Ingreso período
                </th>
                <th scope="col">
                  Proyectado
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="e in resumen.porEmpresa"
                :key="e.empresaId"
              >
                <td
                  data-label="Empresa"
                  class="py-2"
                >
                  {{ e.nombre }}
                </td>
                <td
                  data-label="Pagada"
                  class="py-2"
                >
                  <input
                    type="checkbox"
                    class="print:hidden"
                    :checked="e.pagada"
                    @change="togglePagada(e.empresaId, ($event.target as HTMLInputElement).checked)"
                  >
                  <span class="hidden print:inline">{{ e.pagada ? 'Sí' : 'No' }}</span>
                </td>
                <td
                  data-label="Contratadas"
                  class="py-2"
                >
                  <!-- Editable aquí solo si la empresa tiene horas fijas; si no, se calculan solas
                     desde las sesiones de sus coachees (se cambia en Empresas). -->
                  <input
                    v-if="e.horasFijas"
                    type="number"
                    min="0"
                    :value="e.horasContratadas ?? ''"
                    class="w-16 rounded border border-[var(--color-line)] px-1 py-0.5 text-xs print:hidden"
                    @change="guardarHorasContratadas(e.empresaId, Number(($event.target as HTMLInputElement).value))"
                  >
                  <span :class="e.horasFijas ? 'hidden print:inline' : ''">{{ e.horasContratadas ?? '—' }}</span>
                  <span
                    v-if="!e.horasFijas"
                    class="block text-xs text-[var(--color-muted)] print:hidden"
                  >según sesiones</span>
                </td>
                <td
                  data-label="Consumidas"
                  class="py-2"
                >
                  {{ e.horasConsumidas }}
                </td>
                <td
                  data-label="Ingreso período"
                  class="py-2"
                >
                  {{ monto(e.ingresoDelPeriodo) }}
                </td>
                <td
                  data-label="Proyectado"
                  class="py-2"
                >
                  {{ monto(e.ingresoProyectado) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-3 text-xs text-[var(--color-muted)]">
          "Proyectado" solo cuenta empresas marcadas como "Pagada" — es el ingreso que puedes dar
          por confirmado, no todo lo que hay agendado. La empresa ve, en su propia Finanzas, el
          gasto agendado sin ese filtro, así que ese número puede ser mayor al tuyo.
        </p>
      </div>
    </details>

    <details
      data-imprimible
      class="group rounded-2xl border border-[var(--color-line)] bg-white"
    >
      <summary class="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <h2 class="min-w-0 flex-1 text-sm font-medium">
          Cartera de coachees
        </h2>
        <span class="shrink-0 text-xs text-[var(--color-muted)]">
          {{ resumen.carteraCoachees.length }} {{ resumen.carteraCoachees.length === 1 ? 'coachee' : 'coachees' }}
          <span class="group-open:hidden">· Ver</span><span class="hidden group-open:inline">· Ocultar</span>
        </span>
      </summary>
      <div class="px-4 pb-4">
        <p class="mb-3 text-xs text-[var(--color-muted)]">
          Todos tus coachees activos, tengan o no sesiones este mes. "Agendado" es el valor de lo
          agendado en el período; "Confirmado" solo cuenta a los independientes y a las empresas
          marcadas como "Pagada".
        </p>
        <input
          v-if="resumen.carteraCoachees.length > CARTERA_POR_PAGINA"
          v-model="busquedaCartera"
          type="search"
          placeholder="Buscar por coachee o empresa…"
          aria-label="Buscar en la cartera"
          class="field-input mb-3 w-full sm:max-w-xs print:hidden"
        >
        <p
          v-if="resumen.carteraCoachees.length === 0"
          class="text-sm text-[var(--color-muted)]"
        >
          No tienes coachees activos.
        </p>
        <div
          v-else
          class="data-table-wrap"
        >
          <table class="data-table data-table--cards">
            <thead>
              <tr>
                <th scope="col">
                  Coachee
                </th>
                <th scope="col">
                  Empresa
                </th>
                <th scope="col">
                  Sesiones
                </th>
                <th scope="col">
                  Horas mes
                </th>
                <th scope="col">
                  Agendado
                </th>
                <th scope="col">
                  Confirmado
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="c in carteraPagina"
                :key="c.coacheeId"
              >
                <td
                  data-label="Coachee"
                  class="py-2"
                >
                  <button
                    type="button"
                    class="transition-colors hover:text-[var(--color-sage)] hover:underline print:pointer-events-none"
                    @click="verCoachee(c.coacheeId)"
                  >
                    {{ c.nombre }}
                  </button>
                </td>
                <td
                  data-label="Empresa"
                  class="py-2 text-[var(--color-ink)]/70"
                >
                  {{ c.empresaNombre ?? 'Independiente' }}
                  <StatusBadge
                    v-if="c.empresaPagada === false"
                    tone="bronze"
                    class="ml-1"
                    title="Marca la empresa como pagada en la tabla de arriba para contarlo como ingreso confirmado"
                  >
                    Pago pendiente
                  </StatusBadge>
                </td>
                <td
                  data-label="Sesiones"
                  class="py-2 cifra text-xs"
                >
                  <span v-if="c.totalSesiones !== null">{{ c.sesionesRealizadas }}/{{ c.totalSesiones }}</span>
                  <span
                    v-else
                    class="font-[family-name:var(--font-body)] text-[var(--color-bronze)]"
                  >Sin ciclo</span>
                </td>
                <td
                  data-label="Horas mes"
                  class="py-2"
                  :class="c.horasDelPeriodo === 0 ? 'max-sm:hidden' : ''"
                >
                  {{ c.horasDelPeriodo }}
                </td>
                <td
                  data-label="Agendado"
                  class="py-2"
                  :class="c.montoAgendadoDelPeriodo === 0 ? 'max-sm:hidden' : ''"
                >
                  {{ monto(c.montoAgendadoDelPeriodo) }}
                </td>
                <td
                  data-label="Confirmado"
                  class="py-2"
                  :class="c.ingresoConfirmadoDelPeriodo === 0 ? 'max-sm:hidden' : ''"
                >
                  {{ monto(c.ingresoConfirmadoDelPeriodo) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Pagination
          v-if="carteraFiltrada.length > CARTERA_POR_PAGINA"
          v-model:page="paginaCartera"
          class="mt-3 print:hidden"
          :total-items="carteraFiltrada.length"
          :page-size="CARTERA_POR_PAGINA"
        />
      </div>
    </details>
  </div>
</template>
