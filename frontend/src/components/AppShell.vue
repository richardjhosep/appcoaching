<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { changeOwnPassword } from '../api/users'
import { obtenerUrlMiFotoCoachee } from '../api/coachees'
import { obtenerUrlFoto } from '../api/perfilCoach'
import { ApiError } from '../api/client'
import { notifyError, notifySuccess } from '../lib/notify'
import { validateNewPassword } from '../lib/password'
import AppLogo from './AppLogo.vue'
import AppButton from './AppButton.vue'
import AppModal from './AppModal.vue'
import NavIcon from './NavIcon.vue'
import BusquedaGlobal from './BusquedaGlobal.vue'
import NotificationBell from './NotificationBell.vue'
import PasswordField from './PasswordField.vue'
import PasswordStrengthMeter from './PasswordStrengthMeter.vue'

const auth = useAuthStore()
const router = useRouter()
// Grupos plegables abiertos (por etiqueta). Entrar a una de sus pantallas lo abre solo.
const gruposAbiertos = reactive<Record<string, boolean>>({})


const SIDEBAR_KEY = 'coaching.sidebarOpen'
function initialSidebarOpen(): boolean {
  const stored = localStorage.getItem(SIDEBAR_KEY)
  if (stored !== null) return stored === 'true'
  return window.matchMedia('(min-width: 640px)').matches
}
const sidebarOpen = ref(initialSidebarOpen())
watch(sidebarOpen, (value) => localStorage.setItem(SIDEBAR_KEY, String(value)))

const userPanelOpen = ref(false)

const rolLabels: Record<'coach' | 'coachee' | 'empresa', string> = {
  coach: 'Coach',
  coachee: 'Coachee',
  empresa: 'Empresa',
}

const avatarInitials = computed(() => {
  const nombre = auth.user?.nombre
  if (nombre) {
    const partes = nombre.trim().split(/\s+/)
    const primera = partes[0]?.[0] ?? ''
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
    return (primera + ultima).toUpperCase()
  }
  return auth.user?.email.slice(0, 2).toUpperCase() ?? '?'
})

// Coach y coachee pueden tener foto propia — la empresa se queda en iniciales (no tiene un
// perfil con foto). Se carga una vez al montar el shell (no hay store global de perfil hoy).
const avatarFotoUrl = ref<string | null>(null)
onMounted(async () => {
  if (auth.user?.role === 'coach') {
    avatarFotoUrl.value = await obtenerUrlFoto()
  } else if (auth.user?.role === 'coachee') {
    avatarFotoUrl.value = await obtenerUrlMiFotoCoachee()
  }
})

interface NavItem {
  to: string
  label: string
  icon: string
}

interface NavGroup {
  // Sin label = va pegado al grupo anterior, sin separador ni título (para que el
  // primer grupo — Panorama solo — no lleve una línea encima de la nada).
  label?: string
  // Grupo que se pliega: lo de uso esporádico (administración) no compite con lo diario.
  plegable?: boolean
  items: NavItem[]
}

// Agrupado por rol, mismo criterio que coachNavGroups: Mi Aprendizaje es el resumen
// (sin grupo, primero), "Mi proceso" es la relación de coaching en sí (plan/sesiones/
// progreso), "Estudiar" es todo el material y las herramientas de práctica — Biblioteca
// y práctica son una sola entrada.
const coacheeNavGroups: NavGroup[] = [
  { items: [{ to: '/coachee/mi-aprendizaje', label: 'Mi Aprendizaje', icon: 'dashboard' }] },
  {
    label: 'Mi proceso',
    items: [
      { to: '/coachee/plan', label: 'Plan', icon: 'planes' },
      { to: '/coachee/sesiones', label: 'Sesiones', icon: 'sesiones' },
      { to: '/coachee/progreso', label: 'Progreso', icon: 'progreso' },
      { to: '/coachee/mi-coach', label: 'Mi Coach', icon: 'contacto' },
    ],
  },
  {
    label: 'Estudiar',
    items: [
      // Biblioteca (material del coach) y todo el entrenamiento (quiz, flashcards, mapas, rueda
      // de la vida…) viven juntos en /coachee/aprender como pestañas (ver AprenderView.vue).
      { to: '/coachee/aprender', label: 'Aprender', icon: 'formacion' },
    ],
  },
  // Perfil y cuenta (documentos, inversión, contraseña) no son parte del "proceso" de
  // coaching: viven juntos aparte, con íconos propios (antes Mi Coach y Mi perfil
  // compartían 'contacto' y Mi cuenta usaba el de 'legal').
  {
    label: 'Yo',
    items: [
      { to: '/coachee/perfil', label: 'Mi perfil', icon: 'usuarios' },
      { to: '/coachee/cuenta', label: 'Mi cuenta', icon: 'configuracion' },
    ],
  },
]

// Agrupado en 3 bloques, no alfabético: quién trabajas (Coachees/Empresas) primero
// porque son la entidad central de la app — todo lo demás (planes, recursos) es "de un
// coachee" —, después el trabajo de coaching en sí, y al final negocio/legal/admin.
const coachNavGroups: NavGroup[] = [
  { items: [{ to: '/coach/dashboard', label: 'Panorama', icon: 'dashboard' }] },
  {
    label: 'Coaching',
    items: [
      { to: '/coach/coachees', label: 'Coachees', icon: 'coachees' },
      { to: '/coach/agenda', label: 'Mi agenda', icon: 'sesiones' },
      { to: '/coach/prospectos', label: 'Prospectos', icon: 'prospectos' },
      { to: '/coach/empresas', label: 'Empresas', icon: 'empresas' },
    ],
  },
  {
    label: 'Trabajo',
    items: [
      { to: '/coach/planes', label: 'Planes', icon: 'planes' },
      { to: '/coach/recursos', label: 'Recursos', icon: 'recursos' },
      // Quiz/Flashcards/Mapas/Ejercicios/Test de Estilo eran 5 ítems propios acá — muy
      // parecidos entre sí (misma pantalla lista→detalle), ahora conviven en /coach/herramientas
      // como pestañas (ver HerramientasView.vue). Se llamó "Estudiar" hasta que el coach
      // reportó que confundía — ese verbo describe lo que hace el COACHEE, no algo que el
      // coach hace; "Herramientas" queda como hermano de "Recursos" (mismo par que ya usa
      // el coachee: Biblioteca / Playground).
      { to: '/coach/herramientas', label: 'Herramientas', icon: 'biblioteca' },
    ],
  },
  {
    label: 'Administración',
    plegable: true,
    items: [
      { to: '/coach/negocio', label: 'Negocio', icon: 'negocio' },
      { to: '/coach/legal', label: 'Legal y auditoría', icon: 'legal' },
      { to: '/coach/usuarios', label: 'Usuarios', icon: 'usuarios' },
      { to: '/coach/configuracion', label: 'Configuración', icon: 'configuracion' },
    ],
  },
  { items: [{ to: '/coach/perfil', label: 'Mi perfil', icon: 'contacto' }] },
]

const empresaNavGroups: NavGroup[] = [
  {
    items: [
      { to: '/empresa/dashboard', label: 'Resumen', icon: 'dashboard' },
      { to: '/empresa/coachees', label: 'Coachees', icon: 'coachees' },
      { to: '/empresa/calendario', label: 'Calendario', icon: 'sesiones' },
      { to: '/empresa/finanzas', label: 'Finanzas', icon: 'negocio' },
      { to: '/empresa/informe', label: 'Informe', icon: 'certificado' },
      { to: '/empresa/satisfaccion', label: 'Satisfacción', icon: 'satisfaccion' },
      { to: '/empresa/competencias', label: 'Competencias', icon: 'objetivo' },
      { to: '/empresa/coach', label: 'Mi Coach', icon: 'contacto' },
    ],
  },
]

// Barra inferior solo para el coachee en móvil: lo que más usa queda al alcance del pulgar y
// "Más" abre el menú completo.
const coacheeTabsMovil: NavItem[] = [
  { to: '/coachee/mi-aprendizaje', label: 'Inicio', icon: 'dashboard' },
  { to: '/coachee/sesiones', label: 'Sesiones', icon: 'sesiones' },
  { to: '/coachee/plan', label: 'Plan', icon: 'planes' },
  { to: '/coachee/progreso', label: 'Progreso', icon: 'progreso' },
]

const navGroups = computed<NavGroup[]>(() => {
  if (auth.user?.role === 'coachee') return coacheeNavGroups
  if (auth.user?.role === 'coach') return coachNavGroups
  if (auth.user?.role === 'empresa') return empresaNavGroups
  return []
})

// Abierto si el coach lo abrió a mano o si está parado en una de sus pantallas.
function grupoAbierto(g: NavGroup): boolean {
  if (!g.label) return true
  if (g.label in gruposAbiertos) return gruposAbiertos[g.label]!
  const ruta = router.currentRoute.value.path
  return g.items.some((i) => ruta === i.to || ruta.startsWith(`${i.to}/`))
}

function onShellKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (userPanelOpen.value) {
    userPanelOpen.value = false
  } else if (sidebarOpen.value && !window.matchMedia('(min-width: 640px)').matches) {
    sidebarOpen.value = false
  }
}
onMounted(() => document.addEventListener('keydown', onShellKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onShellKeydown))

function closeOnMobileNav() {
  if (!window.matchMedia('(min-width: 640px)').matches) {
    sidebarOpen.value = false
  }
}

async function handleLogout() {
  userPanelOpen.value = false
  if (auth.enVerComo) {
    await salirVerComo()
    return
  }
  await auth.logout()
  await router.push({ name: 'login' })
}

// --- "Ver como" (solo superadmin) ---
const nombreVisto = computed(() => auth.user?.nombre ?? auth.user?.email ?? '')
async function salirVerComo() {
  await router.push(await auth.salirVerComo())
}

// --- Cambiar contraseña ---
const changePasswordModalOpen = ref(false)
const guardandoPassword = ref(false)
const passwordForm = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' })
const passwordErrors = reactive<{ newPassword?: string; confirmPassword?: string }>({})

function abrirCambiarPassword() {
  userPanelOpen.value = false
  passwordForm.currentPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  passwordErrors.newPassword = undefined
  passwordErrors.confirmPassword = undefined
  changePasswordModalOpen.value = true
}

function validarPassword(): boolean {
  passwordErrors.newPassword = validateNewPassword(passwordForm.newPassword)
  passwordErrors.confirmPassword = passwordForm.confirmPassword !== passwordForm.newPassword
    ? 'Las contraseñas no coinciden.'
    : undefined
  return !passwordErrors.newPassword && !passwordErrors.confirmPassword
}

async function guardarPassword() {
  if (!validarPassword()) return
  guardandoPassword.value = true
  try {
    const tokens = await changeOwnPassword(passwordForm.currentPassword, passwordForm.newPassword)
    auth.setTokens(tokens.accessToken, tokens.refreshToken)
    changePasswordModalOpen.value = false
    await notifySuccess('Contraseña actualizada')
  } catch (err) {
    await notifyError('No se pudo cambiar la contraseña', err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
  } finally {
    guardandoPassword.value = false
  }
}

</script>

<template>
  <div class="min-h-screen bg-[var(--color-ivory)] text-[var(--color-ink)]">
    <div
      v-if="sidebarOpen"
      class="fixed inset-0 z-30 bg-[var(--color-scrim)] sm:hidden"
      aria-hidden="true"
      @click="sidebarOpen = false"
    />

    <aside
      class="fixed inset-y-0 left-0 z-40 flex w-64 -translate-x-full flex-col bg-[var(--color-forest)] text-[var(--color-parchment)] transition-transform duration-200 print:hidden"
      :class="{ 'translate-x-0': sidebarOpen }"
    >
      <div class="flex items-center justify-between px-5 py-5">
        <AppLogo
          :size="30"
          dark
        />
        <button
          type="button"
          aria-label="Cerrar menú"
          class="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10 sm:h-9 sm:w-9"
          @click="sidebarOpen = false"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          ><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

      <div
        v-if="auth.user?.role === 'coach'"
        class="border-b border-white/10 px-4 py-3"
      >
        <BusquedaGlobal />
      </div>

      <nav
        aria-label="Navegación principal"
        class="flex-1 select-none overflow-y-auto px-3 py-3"
      >
        <div
          v-for="(group, i) in navGroups"
          :key="i"
          :class="i > 0 ? 'mt-3 border-t border-white/10 pt-3' : ''"
        >
          <button
            v-if="group.label && group.plegable"
            type="button"
            class="mb-1 flex w-full items-center justify-between rounded px-3 text-xs font-medium uppercase tracking-wide text-[var(--color-parchment)]/60 hover:text-[var(--color-parchment)]"
            :aria-expanded="grupoAbierto(group)"
            @click="gruposAbiertos[group.label] = !grupoAbierto(group)"
          >
            {{ group.label }}
            <NavIcon
              name="flecha-abajo"
              :size="14"
              :class="grupoAbierto(group) ? 'rotate-180' : ''"
            />
          </button>
          <p
            v-else-if="group.label"
            class="mb-1 px-3 text-xs font-medium uppercase tracking-wide text-[var(--color-parchment)]/60"
          >
            {{ group.label }}
          </p>
          <div
            v-show="!group.plegable || grupoAbierto(group)"
            class="space-y-0.5"
          >
            <RouterLink
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--color-parchment)]/80 transition-colors hover:bg-white/10 hover:text-[var(--color-parchment)]"
              active-class="bg-white/10 text-[var(--color-parchment)] font-medium shadow-[inset_3px_0_0_var(--color-amber)]"
              @click="closeOnMobileNav"
            >
              <NavIcon :name="item.icon" />
              {{ item.label }}
            </RouterLink>
          </div>
        </div>
      </nav>
    </aside>

    <main
      class="print:pl-0!"
      :class="{ 'sm:pl-64': sidebarOpen, 'pb-20 sm:pb-0': auth.user?.role === 'coachee' }"
    >
      <!-- Franja fija mientras el superadmin mira la plataforma como otro usuario: deja claro
           que es solo lectura y da la salida a un clic. -->
      <div
        v-if="auth.enVerComo"
        class="sticky top-0 z-30 flex h-8 flex-wrap items-center justify-center gap-x-3 overflow-hidden bg-[var(--color-saltup)] px-4 text-center text-xs font-medium text-white print:hidden"
        role="status"
      >
        <span class="inline-flex items-center gap-1.5">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          ><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" /><circle
            cx="12"
            cy="12"
            r="3"
          /></svg>
          Estás viendo como <strong>{{ nombreVisto }}</strong> ({{ auth.user ? rolLabels[auth.user.role] : '' }}) · solo lectura
        </span>
        <button
          type="button"
          class="rounded-full bg-white/20 px-3 py-0.5 font-semibold hover:bg-white/30"
          @click="salirVerComo"
        >
          Volver a mi cuenta
        </button>
      </div>
      <header
        class="sticky z-20 flex items-center gap-3 border-b"
        :class="[auth.enVerComo ? 'top-8' : 'top-0', 'border-[var(--color-line)] bg-[var(--color-ivory)] px-4 py-3 sm:px-8 print:hidden']"
      >
        <button
          v-if="!sidebarOpen"
          type="button"
          aria-label="Abrir menú"
          class="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[var(--color-parchment)]/60 sm:h-9 sm:w-9"
          @click="sidebarOpen = true"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          ><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <div class="flex-1" />
        <template v-if="auth.user">
          <!-- Hoy ningún evento del backend notifica al rol empresa (solo coach/coachee):
               una campana que siempre está vacía solo confunde. -->
          <NotificationBell v-if="auth.user.role !== 'empresa'" />
          <div class="relative">
            <button
              type="button"
              aria-label="Cuenta"
              aria-haspopup="true"
              :aria-expanded="userPanelOpen"
              class="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary)] text-xs font-semibold sm:h-9 sm:w-9 text-[var(--color-on-primary)]"
              @click="userPanelOpen = !userPanelOpen"
            >
              <img
                v-if="avatarFotoUrl"
                :src="avatarFotoUrl"
                alt=""
                class="h-full w-full object-cover"
              >
              <template v-else>
                {{ avatarInitials }}
              </template>
            </button>
            <button
              v-if="userPanelOpen"
              aria-label="Cerrar panel de cuenta"
              class="fixed inset-0 z-20 cursor-default"
              @click="userPanelOpen = false"
            />
            <div
              v-if="userPanelOpen"
              class="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-[var(--color-line)] bg-white p-4 shadow-[var(--shadow-pop)]"
            >
              <div class="flex items-center gap-3">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)]">
                  <img
                    v-if="avatarFotoUrl"
                    :src="avatarFotoUrl"
                    alt=""
                    class="h-full w-full object-cover"
                  >
                  <template v-else>
                    {{ avatarInitials }}
                  </template>
                </div>
                <div class="min-w-0">
                  <p class="truncate font-[family-name:var(--font-heading)] text-sm font-semibold">
                    {{ auth.user.nombre || rolLabels[auth.user.role] }}
                  </p>
                  <span class="mt-0.5 inline-block rounded-full bg-[var(--color-parchment)] px-2 py-0.5 text-xs uppercase tracking-wide text-[var(--color-muted)]">
                    {{ rolLabels[auth.user.role] }}
                  </span>
                </div>
              </div>
              <p class="mt-2 truncate text-xs text-[var(--color-muted)]">
                {{ auth.user.email }}
              </p>

              <div class="mt-3 space-y-0.5 border-t border-[var(--color-line)] pt-2">
                <button
                  type="button"
                  class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--color-parchment)]/50"
                  @click="abrirCambiarPassword"
                >
                  <NavIcon name="password" />
                  Cambiar contraseña
                </button>
              </div>

              <div class="mt-2 space-y-0.5 border-t border-[var(--color-line)] pt-2">
                <button
                  type="button"
                  class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-[var(--color-bronze)] hover:bg-[var(--color-bronze)]/10"
                  @click="handleLogout"
                >
                  <NavIcon name="logout" />
                  Cerrar sesión
                </button>
              </div>
            </div>
          </div>
        </template>
      </header>
      <div class="entrada max-w-[1600px] px-4 py-6 sm:px-8 sm:py-8">
        <slot />
      </div>
    </main>

    <nav
      v-if="auth.user?.role === 'coachee'"
      aria-label="Navegación rápida"
      class="fixed inset-x-0 bottom-0 z-20 flex border-t border-[var(--color-line)] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden print:hidden"
    >
      <RouterLink
        v-for="item in coacheeTabsMovil"
        :key="item.to"
        :to="item.to"
        class="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] text-[var(--color-muted)] transition-colors"
        active-class="font-semibold text-[var(--color-sage)]"
      >
        <NavIcon
          :name="item.icon"
          :size="20"
        />
        {{ item.label }}
      </RouterLink>
      <button
        type="button"
        class="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] text-[var(--color-muted)]"
        @click="sidebarOpen = true"
      >
        <NavIcon
          name="lista"
          :size="20"
        />
        Más
      </button>
    </nav>

    <AppModal
      v-if="changePasswordModalOpen"
      title="Cambiar contraseña"
      @close="changePasswordModalOpen = false"
    >
      <form
        class="space-y-4"
        @submit.prevent="guardarPassword"
      >
        <PasswordField
          v-model="passwordForm.currentPassword"
          label="Contraseña actual"
          autocomplete="current-password"
        />

        <div>
          <PasswordField
            v-model="passwordForm.newPassword"
            label="Nueva contraseña"
            autocomplete="new-password"
            :minlength="12"
            :invalid="!!passwordErrors.newPassword"
          >
            <span
              v-if="passwordErrors.newPassword"
              class="mt-1 block text-xs text-[var(--color-danger)]"
            >{{ passwordErrors.newPassword }}</span>
          </PasswordField>
          <PasswordStrengthMeter :password="passwordForm.newPassword" />
        </div>

        <PasswordField
          v-model="passwordForm.confirmPassword"
          label="Confirmar nueva contraseña"
          autocomplete="new-password"
          :minlength="12"
          :invalid="!!passwordErrors.confirmPassword"
        >
          <span
            v-if="passwordErrors.confirmPassword"
            class="mt-1 block text-xs text-[var(--color-danger)]"
          >{{ passwordErrors.confirmPassword }}</span>
        </PasswordField>

        <div class="flex justify-end gap-2 pt-2">
          <AppButton
            variant="secondary"
            @click="changePasswordModalOpen = false"
          >
            Cancelar
          </AppButton>
          <AppButton
            type="submit"
            :loading="guardandoPassword"
          >
            {{ guardandoPassword ? 'Guardando…' : 'Guardar' }}
          </AppButton>
        </div>
      </form>
    </AppModal>
  </div>
</template>
