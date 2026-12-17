import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PlanDesarrolloView from './PlanDesarrolloView.vue'

vi.mock('../../api/planesDesarrollo', async () => {
  const actual = await vi.importActual<typeof import('../../api/planesDesarrollo')>('../../api/planesDesarrollo')
  return { ...actual, getOwnPlan: vi.fn() }
})
vi.mock('../../api/competencias', async () => {
  const actual = await vi.importActual<typeof import('../../api/competencias')>('../../api/competencias')
  return { ...actual, listCompetenciasParaMiPlan: vi.fn() }
})
vi.mock('../../api/ciclos', async () => {
  const actual = await vi.importActual<typeof import('../../api/ciclos')>('../../api/ciclos')
  return { ...actual, getMiCicloActual: vi.fn(), getMisCiclos: vi.fn() }
})

import { getOwnPlan } from '../../api/planesDesarrollo'
import { listCompetenciasParaMiPlan } from '../../api/competencias'
import { getMiCicloActual, getMisCiclos } from '../../api/ciclos'

const stubs = {
  CicloStepper: true,
  DefinicionTab: { template: '<div data-test="definicion" />' },
  HabitoEjecucionTab: { template: '<div data-test="habito" />' },
  FormacionTab: { template: '<div data-test="formacion" />' },
}

describe('PlanDesarrolloView (coachee)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getOwnPlan).mockResolvedValue({ id: 'p1', estado: 'sin_enviar', updatedAt: '2026-01-01T00:00:00.000Z', competencia: null } as never)
    vi.mocked(listCompetenciasParaMiPlan).mockResolvedValue([])
    vi.mocked(getMiCicloActual).mockResolvedValue(null)
    vi.mocked(getMisCiclos).mockResolvedValue([])
  })

  it('renders the sections as an accessible tablist and switches between them', async () => {
    const wrapper = mount(PlanDesarrolloView, { global: { stubs } })
    await flushPromises()

    expect(wrapper.find('[role="tablist"]').exists()).toBe(true)
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['Definición', 'Hábito y ejecución', 'Formación', 'Mi cargo'])
    expect(tabs[0].attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[data-test="definicion"]').exists()).toBe(true)

    await tabs[1].trigger('click')
    expect(wrapper.find('[data-test="habito"]').exists()).toBe(true)
    expect(wrapper.findAll('[role="tab"]')[1].attributes('aria-selected')).toBe('true')
  })

  it('con el ciclo ya cerrado avisa dónde están el certificado y la retroalimentación', async () => {
    vi.mocked(getMisCiclos).mockResolvedValue([{ id: 'c1', fechaCierre: '2026-12-17T12:00:00.000Z' } as never])
    const wrapper = mount(PlanDesarrolloView, { global: { stubs: { ...stubs, RouterLink: { template: '<a><slot /></a>' } } } })
    await flushPromises()
    expect(wrapper.text()).toContain('Tu proceso terminó')
    expect(wrapper.text()).toContain('Progreso')
    // El aviso reemplaza al estado vacío "no hay ciclo abierto" (decían casi lo mismo y ocupaban alto).
    expect(wrapper.findComponent({ name: 'CicloStepper' }).exists()).toBe(false)
  })

  it('con un ciclo abierto no muestra ese aviso', async () => {
    vi.mocked(getMiCicloActual).mockResolvedValue({ id: 'c2', fechaCierre: null } as never)
    vi.mocked(getMisCiclos).mockResolvedValue([{ id: 'c1', fechaCierre: '2026-01-01T12:00:00.000Z' } as never])
    const wrapper = mount(PlanDesarrolloView, { global: { stubs } })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Tu proceso terminó')
  })

  it('shows an error state with retry when the plan fails to load', async () => {
    vi.mocked(getOwnPlan).mockRejectedValueOnce(new Error('plan caído'))

    const wrapper = mount(PlanDesarrolloView, { global: { stubs } })
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('plan caído')

    await wrapper.findAll('button').find((b) => b.text() === 'Reintentar')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="tablist"]').exists()).toBe(true)
  })
})
