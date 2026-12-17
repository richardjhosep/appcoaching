import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import AprenderView from './AprenderView.vue'
import BibliotecaTab from './playground/BibliotecaTab.vue'
import QuizTab from './playground/QuizTab.vue'
import FlashcardsTab from './playground/FlashcardsTab.vue'
import MapasTab from './playground/MapasTab.vue'
import MisMapasTab from './playground/MisMapasTab.vue'
import EjerciciosTab from './playground/EjerciciosTab.vue'
import TestEstiloTab from './playground/TestEstiloTab.vue'
import PizarraTab from './playground/PizarraTab.vue'

vi.mock('../../api/recursos', () => ({ getMisRecursos: vi.fn() }))
vi.mock('../../api/quiz', async () => {
  const actual = await vi.importActual<typeof import('../../api/quiz')>('../../api/quiz')
  return { ...actual, listQuizzesDisponibles: vi.fn() }
})
vi.mock('../../api/flashcards', async () => {
  const actual = await vi.importActual<typeof import('../../api/flashcards')>('../../api/flashcards')
  return { ...actual, listFlashcardsDisponibles: vi.fn() }
})
vi.mock('../../api/mapas', async () => {
  const actual = await vi.importActual<typeof import('../../api/mapas')>('../../api/mapas')
  return { ...actual, listMapasDisponibles: vi.fn() }
})
vi.mock('../../api/mapasPersonales', () => ({
  listMapasPersonales: vi.fn(),
}))
vi.mock('../../api/ejercicios', async () => {
  const actual = await vi.importActual<typeof import('../../api/ejercicios')>('../../api/ejercicios')
  return { ...actual, listEjerciciosDisponibles: vi.fn() }
})
vi.mock('../../api/testEstilo', async () => {
  const actual = await vi.importActual<typeof import('../../api/testEstilo')>('../../api/testEstilo')
  return { ...actual, listTestsEstiloDisponibles: vi.fn() }
})
vi.mock('../../api/pizarra', () => ({
  listarNotas: vi.fn(),
}))

import { getMisRecursos } from '../../api/recursos'
import { listQuizzesDisponibles } from '../../api/quiz'
import { listFlashcardsDisponibles } from '../../api/flashcards'
import { listMapasDisponibles } from '../../api/mapas'
import { listMapasPersonales } from '../../api/mapasPersonales'
import { listEjerciciosDisponibles } from '../../api/ejercicios'
import { listTestsEstiloDisponibles } from '../../api/testEstilo'
import { listarNotas } from '../../api/pizarra'

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/coachee/aprender', component: AprenderView }],
})

const stubs = {
  QuizTab: true,
  FlashcardsTab: true,
  MapasTab: true,
  MisMapasTab: true,
  EjerciciosTab: true,
  TestEstiloTab: true,
  BibliotecaTab: true,
  RuedaVidaTab: true,
  PizarraTab: true,
}

describe('AprenderView', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    vi.mocked(getMisRecursos).mockResolvedValue([{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }] as never)
    vi.mocked(listQuizzesDisponibles).mockResolvedValue([{ id: 'q1' }] as never)
    vi.mocked(listFlashcardsDisponibles).mockResolvedValue([{ id: 'f1' }, { id: 'f2' }] as never)
    vi.mocked(listMapasDisponibles).mockResolvedValue([] as never)
    vi.mocked(listMapasPersonales).mockResolvedValue([{ id: 'mp1' }] as never)
    vi.mocked(listarNotas).mockResolvedValue([] as never)
    vi.mocked(listEjerciciosDisponibles).mockResolvedValue([{ id: 'e1' }] as never)
    vi.mocked(listTestsEstiloDisponibles).mockResolvedValue([] as never)
    await router.push('/coachee/aprender')
    await router.isReady()
  })

  it('defaults to the "Biblioteca" tab, with its resource count', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    expect(wrapper.findComponent(BibliotecaTab).exists()).toBe(true)
    expect(wrapper.findComponent(QuizTab).exists()).toBe(false)
    const biblioteca = wrapper.findAll('button').find((b) => b.text().includes('Biblioteca'))
    expect(biblioteca!.text()).toContain('3')
  })

  it('opens the "Quiz" tab from a ?tab=quiz link', async () => {
    await router.push('/coachee/aprender?tab=quiz')
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    expect(wrapper.findComponent(QuizTab).exists()).toBe(true)
    expect(wrapper.findComponent(FlashcardsTab).exists()).toBe(false)
  })

  it('switches to "Test de Estilo" on click, without a full reload', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const testBtn = wrapper.findAll('button').find((b) => b.text().includes('Test de Estilo'))
    await testBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(TestEstiloTab).exists()).toBe(true)
    expect(wrapper.findComponent(QuizTab).exists()).toBe(false)
    expect(router.currentRoute.value.query.tab).toBe('test-estilo')
  })

  it('switches to "Conversaciones difíciles" on click', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const ejerciciosBtn = wrapper.findAll('button').find((b) => b.text().includes('Conversaciones difíciles'))
    await ejerciciosBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(EjerciciosTab).exists()).toBe(true)
    expect(router.currentRoute.value.query.tab).toBe('ejercicios')
  })

  it('switches to "Mapas mentales" on click', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const mapasBtn = wrapper.findAll('button').find((b) => b.text().includes('Mapas mentales'))
    await mapasBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(MapasTab).exists()).toBe(true)
    expect(router.currentRoute.value.query.tab).toBe('mapas')
  })

  it('switches to "Mis mapas" on click', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const misMapasBtn = wrapper.findAll('button').find((b) => b.text().includes('Mis mapas'))
    await misMapasBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(MisMapasTab).exists()).toBe(true)
    expect(router.currentRoute.value.query.tab).toBe('mis-mapas')
  })

  it('switches to "Mi pizarra" on click', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const pizarraBtn = wrapper.findAll('button').find((b) => b.text().includes('Mi pizarra'))
    await pizarraBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(PizarraTab).exists()).toBe(true)
    expect(router.currentRoute.value.query.tab).toBe('pizarra')
  })

  it('shows a live item count on each tab', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const tabs = wrapper.findAll('[role="tab"]').map((t) => t.text().replace(/\s+/g, ' '))
    // Con conteo se escribe el detalle; en cero no se muestra nada (sin "0").
    expect(tabs).toContain('Quiz 1 quiz')
    expect(tabs).toContain('Flashcards 2 mazos')
    expect(tabs).toContain('Mapas mentales')
    expect(tabs).toContain('Mis mapas 1 mapa')
    expect(tabs).toContain('Mi pizarra')
    expect(tabs).toContain('Conversaciones difíciles 1 ejercicio')
    expect(tabs).toContain('Test de Estilo')
  })

  it('exposes the sections as an accessible tablist with the active one selected', async () => {
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    // Una sola cuadrícula con las 9 secciones.
    expect(wrapper.findAll('[role="tablist"]')).toHaveLength(1)
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(9)
    const seleccionadas = wrapper.findAll('[role="tab"][aria-selected="true"]')
    expect(seleccionadas).toHaveLength(1)
    expect(seleccionadas[0].text()).toContain('Biblioteca')
  })

  it('still renders the tabs when a count request fails', async () => {
    vi.mocked(listarNotas).mockRejectedValue(new Error('boom'))
    const wrapper = mount(AprenderView, { global: { plugins: [router], stubs } })
    await flushPromises()

    const tabs = wrapper.findAll('[role="tab"]').map((t) => t.text().replace(/\s+/g, ' '))
    expect(tabs).toContain('Mi pizarra')
    expect(tabs).toContain('Quiz 1 quiz')
  })
})
