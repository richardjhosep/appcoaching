<script setup lang="ts">
import SkeletonBlock from '../../../components/SkeletonBlock.vue'
import StatusBadge from '../../../components/StatusBadge.vue'
import { onMounted, ref, watch } from 'vue'
import { getAuditLog, type AuditLog } from '../../../api/audit'
import { verboAuditoria } from '../../../lib/auditFormat'
import { listCoachees, type CoacheeListItem } from '../../../api/coachees'
import { listEmpresas, type Empresa } from '../../../api/empresas'

const logs = ref<AuditLog[]>([])
const loading = ref(true)
const mostrandoTodo = ref(false)
// Se muestran de a 15; el resto se despliega con "Ver más".
const POR_PAGINA = 15
const visibles = ref(POR_PAGINA)

const coachees = ref<CoacheeListItem[]>([])
const empresas = ref<Empresa[]>([])
const targetId = ref('')
const desde = ref('')
const hasta = ref('')

async function cargar() {
  loading.value = true
  visibles.value = POR_PAGINA
  logs.value = await getAuditLog({
    scope: mostrandoTodo.value ? 'todo' : 'coaching',
    targetId: targetId.value || undefined,
    desde: desde.value || undefined,
    hasta: hasta.value || undefined,
  })
  loading.value = false
}

watch([targetId, desde, hasta, mostrandoTodo], cargar)

function limpiarFiltros() {
  targetId.value = ''
  desde.value = ''
  hasta.value = ''
}

const hayFiltrosDeTarget = () => targetId.value || desde.value || hasta.value

onMounted(async () => {
  const [co, emp] = await Promise.all([listCoachees(), listEmpresas()])
  coachees.value = co
  empresas.value = emp
  await cargar()
})

function fechaHora(iso: string): { fecha: string; hora: string } {
  const d = new Date(iso)
  return {
    fecha: d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }),
    hora: d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
  }
}
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-end gap-3">
      <label class="text-xs text-[var(--color-muted)]">
        Empresa o coachee
        <select
          v-model="targetId"
          class="mt-0.5 block rounded-lg border border-[var(--color-line)] px-2 py-1.5 text-sm"
        >
          <option value="">
            Todos
          </option>
          <optgroup label="Empresas">
            <option
              v-for="e in empresas"
              :key="e.id"
              :value="e.id"
            >
              {{ e.nombre }}
            </option>
          </optgroup>
          <optgroup label="Coachees">
            <option
              v-for="c in coachees"
              :key="c.id"
              :value="c.id"
            >
              {{ c.nombre }}
            </option>
          </optgroup>
        </select>
      </label>
      <label class="text-xs text-[var(--color-muted)]">
        Desde
        <input
          v-model="desde"
          type="date"
          class="mt-0.5 block rounded-lg border border-[var(--color-line)] px-2 py-1.5 text-sm"
        >
      </label>
      <label class="text-xs text-[var(--color-muted)]">
        Hasta
        <input
          v-model="hasta"
          type="date"
          class="mt-0.5 block rounded-lg border border-[var(--color-line)] px-2 py-1.5 text-sm"
        >
      </label>
      <button
        v-if="hayFiltrosDeTarget()"
        type="button"
        class="rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-xs text-[var(--color-ink)]/70 hover:bg-[var(--color-parchment)]/60"
        @click="limpiarFiltros"
      >
        Limpiar filtros
      </button>
    </div>

    <SkeletonBlock v-if="loading" />
    <div v-else>
      <p
        v-if="logs.length === 0"
        class="text-sm text-[var(--color-muted)]"
      >
        Todavía no hay actividad registrada con estos filtros.
      </p>
      <ul
        v-else
        class="divide-y divide-[var(--color-line)] overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white"
      >
        <li
          v-for="log in logs.slice(0, visibles)"
          :key="log.id"
          class="px-4 py-2 text-sm"
        >
          <span class="cifra text-xs text-[var(--color-muted)]">
            {{ fechaHora(log.createdAt).fecha }} · {{ fechaHora(log.createdAt).hora }}
          </span>
          <span class="text-[var(--color-muted)]"> — </span>
          <span class="font-medium">{{ log.actorLabel ?? 'Actor no disponible' }}</span>
          <span class="text-[var(--color-muted)]"> — </span>
          <span class="text-[var(--color-ink)]/80">{{ verboAuditoria(log) }}</span>
          <StatusBadge
            v-if="!log.actorLabel"
            class="ml-1.5"
            title="Este registro es de antes de que la auditoría guardara quién hizo cada acción — no es una acción automática del sistema, sólo falta ese dato."
          >
            registro antiguo
          </StatusBadge>
        </li>
      </ul>

      <button
        v-if="logs.length > visibles"
        type="button"
        class="mt-3 mr-4 text-xs font-medium text-[var(--color-sage)] hover:underline"
        @click="visibles += POR_PAGINA"
      >
        Ver más ({{ logs.length - visibles }} restantes)
      </button>
      <button
        type="button"
        class="mt-3 text-xs text-[var(--color-muted)] hover:underline"
        @click="mostrandoTodo = !mostrandoTodo"
      >
        {{ mostrandoTodo
          ? 'Ocultar actividad de la cuenta'
          : 'Mostrar también actividad de la cuenta (inicios de sesión, contraseñas, etc.)' }}
      </button>
    </div>
  </div>
</template>
