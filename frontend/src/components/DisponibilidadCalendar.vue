<script setup lang="ts">
// Grilla semanal de horas libres del coach, para que el coachee pida una sesión — hermano de
// WeekCalendar.vue pero con un modo de interacción distinto (acá el click siempre pide un
// horario, nunca abre un link ni hace scroll), así que se mantiene como componente separado
// en vez de agregarle un tercer modo a WeekCalendar.
import { computed, ref, watch } from 'vue'
import { inicioDeSemana } from '../lib/dateRange'
import DisponibilidadLista from './DisponibilidadLista.vue'
import NavIcon from './NavIcon.vue'

const props = defineProps<{ slots: string[]; proxima?: string | null }>()
const emit = defineEmits<{ 'cambio-semana': [desde: string, hasta: string]; solicitar: [string] }>()

const HORA_INICIO = 7
const HORA_FIN = 21
const ALTO_HORA = 48
const ALTO_TOTAL = (HORA_FIN - HORA_INICIO) * ALTO_HORA

const diasLabel = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM']

const semanaBase = ref(inicioDeSemana())

// Por defecto la lista de horas por día (lo más rápido para pedir una); la grilla semanal es
// opcional y solo en pantallas anchas (en móvil siempre es lista).
const vista = ref<'lista' | 'calendario'>('lista')

function sumarDias(d: Date, n: number): Date {
  const copia = new Date(d)
  copia.setDate(copia.getDate() + n)
  return copia
}

function aFechaCalendario(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const diasSemana = computed(() => Array.from({ length: 7 }, (_, i) => sumarDias(semanaBase.value, i)))
const horas = computed(() => Array.from({ length: HORA_FIN - HORA_INICIO }, (_, i) => HORA_INICIO + i))

function esMismoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function emitirRango() {
  emit(
    'cambio-semana',
    aFechaCalendario(semanaBase.value),
    aFechaCalendario(sumarDias(semanaBase.value, 6)),
  )
}
watch(semanaBase, emitirRango, { immediate: true })

interface Bloque {
  iso: string
  top: number
}

const bloquesPorDia = computed<Bloque[][]>(() =>
  diasSemana.value.map((dia) =>
    props.slots
      .filter((iso) => esMismoDia(new Date(iso), dia))
      .map((iso) => {
        const fecha = new Date(iso)
        const minutosDesdeInicio = (fecha.getHours() - HORA_INICIO) * 60 + fecha.getMinutes()
        return { iso, top: (minutosDesdeInicio / 60) * ALTO_HORA }
      }),
  ),
)

function semanaAnterior() {
  semanaBase.value = sumarDias(semanaBase.value, -7)
}
function semanaSiguiente() {
  semanaBase.value = sumarDias(semanaBase.value, 7)
}
function irAHoy() {
  semanaBase.value = inicioDeSemana()
}

const etiquetaRango = computed(() => {
  const ini = diasSemana.value[0]!
  const fin = diasSemana.value[6]!
  const mes = (d: Date) => d.toLocaleDateString('es-CL', { month: 'short' })
  return ini.getMonth() === fin.getMonth()
    ? `${ini.getDate()}–${fin.getDate()} de ${mes(fin)}`
    : `${ini.getDate()} ${mes(ini)} – ${fin.getDate()} ${mes(fin)}`
})
const esPasado = (d: Date) => {
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  return d.getTime() < hoy.getTime()
}
const etiquetaProxima = computed(() => {
  if (!props.proxima) return null
  const f = new Date(props.proxima)
  const dia = f.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })
  const hora = f.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
  return `${dia} a las ${hora}`
})

const horaLabel = (h: number) => `${String(h).padStart(2, '0')}:00`
const diaLabel = (d: Date) => d.getDate()
const esHoy = (d: Date) => esMismoDia(d, new Date())
</script>

<template>
  <div class="space-y-3">
    <div
      v-if="etiquetaProxima"
      class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-sage)]/40 bg-[var(--color-sage)]/10 p-4"
    >
      <div>
        <p class="text-xs font-medium text-[var(--color-sage)]">
          Próxima hora libre de tu coach
        </p>
        <p class="font-[family-name:var(--font-heading)] text-lg font-semibold first-letter:uppercase">
          {{ etiquetaProxima }}
        </p>
      </div>
      <button
        type="button"
        class="min-h-11 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-medium text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
        @click="emit('solicitar', proxima!)"
      >
        Pedir esta hora
      </button>
    </div>

    <div class="rounded-2xl border border-[var(--color-line)] bg-white p-4">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-3">
          <h2 class="text-sm font-medium">
            Horas disponibles
          </h2>
          <span class="cifra text-sm text-[var(--color-muted)]">{{ etiquetaRango }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <div
            class="hidden rounded-lg border border-[var(--color-line)] p-0.5 sm:flex"
            role="group"
            aria-label="Forma de ver las horas"
          >
            <button
              type="button"
              class="rounded-md px-2.5 py-1 text-xs font-medium"
              :class="vista === 'lista' ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]' : 'text-[var(--color-muted)]'"
              :aria-pressed="vista === 'lista'"
              @click="vista = 'lista'"
            >
              Lista
            </button>
            <button
              type="button"
              class="rounded-md px-2.5 py-1 text-xs font-medium"
              :class="vista === 'calendario' ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]' : 'text-[var(--color-muted)]'"
              :aria-pressed="vista === 'calendario'"
              @click="vista = 'calendario'"
            >
              Calendario
            </button>
          </div>
          <div class="flex items-center gap-1">
            <button
              aria-label="Semana anterior"
              class="min-h-11 min-w-11 rounded-lg border border-[var(--color-line)] px-2 py-1 hover:bg-[var(--color-parchment)]/50 sm:min-h-0 sm:min-w-0"
              @click="semanaAnterior"
            >
              <NavIcon
                name="flecha-izquierda"
                :size="16"
              />
            </button>
            <button
              class="min-h-11 min-w-11 rounded-lg border border-[var(--color-line)] px-2 py-1 hover:bg-[var(--color-parchment)]/50 sm:min-h-0 sm:min-w-0"
              @click="irAHoy"
            >
              Hoy
            </button>
            <button
              aria-label="Semana siguiente"
              class="min-h-11 min-w-11 rounded-lg border border-[var(--color-line)] px-2 py-1 hover:bg-[var(--color-parchment)]/50 sm:min-h-0 sm:min-w-0"
              @click="semanaSiguiente"
            >
              <NavIcon
                name="flecha-derecha"
                :size="16"
              />
            </button>
          </div>
        </div>
      </div>

      <div
        v-if="slots.length === 0"
        class="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-parchment)]/60 px-3 py-2 text-sm text-[var(--color-muted)]"
      >
        <span>Tu coach no tiene horas libres esta semana.</span>
        <button
          type="button"
          class="font-medium text-[var(--color-sage)] underline"
          @click="semanaSiguiente"
        >
          Ver la semana siguiente
        </button>
      </div>

      <!-- Lista por día: por defecto, y siempre en móvil. -->
      <DisponibilidadLista
        :class="vista === 'calendario' ? 'sm:hidden' : ''"
        :dias="diasSemana"
        :slots="slots"
        @solicitar="(iso) => emit('solicitar', iso)"
      />

      <div
        v-if="vista === 'calendario'"
        class="hidden overflow-x-auto sm:block"
      >
        <div class="flex min-w-[640px]">
          <div class="w-12 shrink-0">
            <div class="h-8" />
            <div
              v-for="h in horas"
              :key="h"
              class="pr-1 text-right text-xs font-medium text-[var(--color-muted)]"
              :style="{ height: `${ALTO_HORA}px` }"
            >
              {{ horaLabel(h) }}
            </div>
          </div>

          <div
            v-for="(dia, i) in diasSemana"
            :key="i"
            class="flex-1 border-l border-[var(--color-line)]"
            :class="esPasado(dia) ? 'bg-[var(--color-parchment)]/40 opacity-60' : ''"
          >
            <div
              class="flex h-8 flex-col items-center justify-center text-xs font-medium"
              :class="esHoy(dia) ? 'text-[var(--color-sage)]' : 'text-[var(--color-muted)]'"
            >
              <span>{{ diasLabel[i] }} {{ diaLabel(dia) }}</span>
            </div>
            <div
              class="relative border-t border-[var(--color-line)]"
              :style="{ height: `${ALTO_TOTAL}px` }"
            >
              <div
                v-for="h in horas"
                :key="h"
                class="border-b border-[var(--color-line)]/50"
                :style="{ height: `${ALTO_HORA}px` }"
              />
              <button
                v-for="bloque in bloquesPorDia[i]"
                :key="bloque.iso"
                class="absolute left-0.5 right-0.5 rounded border border-[var(--color-sage)] bg-[var(--color-sage)]/15 px-1 py-0.5 text-left text-xs font-semibold leading-tight text-[var(--color-sage)] hover:bg-[var(--color-sage)]/25"
                :style="{ top: `${bloque.top}px`, height: `${ALTO_HORA}px` }"
                title="Pedir esta hora"
                @click="emit('solicitar', bloque.iso)"
              >
                {{ new Date(bloque.iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
