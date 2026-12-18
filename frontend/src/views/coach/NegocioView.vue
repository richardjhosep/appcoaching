<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import TabBar from '../../components/TabBar.vue'
import ResumenTab from './negocio/ResumenTab.vue'
import ComercialTab from './negocio/ComercialTab.vue'
import FacturacionTab from './negocio/FacturacionTab.vue'

const route = useRoute()
const router = useRouter()

type TabKey = 'resumen' | 'comercial' | 'facturacion'
const tabs: Array<{ key: TabKey; label: string; icon: string }> = [
  { key: 'resumen', label: 'Resumen', icon: 'dashboard' },
  { key: 'comercial', label: 'Comercial', icon: 'comercial' },
  { key: 'facturacion', label: 'Facturación', icon: 'negocio' },
]

const activeTab = computed<TabKey>(() => {
  const q = route.query.tab
  return tabs.some((t) => t.key === q) ? (q as TabKey) : 'resumen'
})

const emitido = new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })

function irATab(tab: TabKey) {
  void router.replace({ query: { ...route.query, tab } })
}
</script>

<template>
  <AppShell>
    <h1 class="mb-4 font-[family-name:var(--font-heading)] text-xl font-semibold">
      Negocio
    </h1>
    <p class="mb-4 hidden text-sm text-[var(--color-muted)] print:block">
      CoachNexus · {{ tabs.find((t) => t.key === activeTab)?.label }} · Emitido el {{ emitido }}
    </p>

    <div class="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <TabBar
        :tabs="tabs"
        :model-value="activeTab"
        @update:model-value="irATab"
      />
      <div id="negocio-acciones" />
    </div>

    <ResumenTab v-if="activeTab === 'resumen'" />
    <ComercialTab v-else-if="activeTab === 'comercial'" />
    <FacturacionTab v-else-if="activeTab === 'facturacion'" />
  </AppShell>
</template>
