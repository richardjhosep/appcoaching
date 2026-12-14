import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import CalendarioView from './CalendarioView.vue'
import type { CalendarizacionEmpresa } from '../../api/negocio'

vi.mock('../../api/negocio', async () => {
  const actual = await vi.importActual<typeof import('../../api/negocio')>('../../api/negocio')
  return { ...actual, getCalendarizacionEmpresa: vi.fn() }
})
vi.mock('../../api/empresas', async () => {
  const actual = await vi.importActual<typeof import('../../api/empresas')>('../../api/empresas')
  return { ...actual, getMyEmpresa: vi.fn().mockResolvedValue({ id: 'e1', nombre: 'Ferronor' }) }
})

import { getCalendarizacionEmpresa } from '../../api/negocio'

const router = createRouter({ history: createWebHistory(), routes: [{ path: '/', component: { template: '<div />' } }] })

const datos: CalendarizacionEmpresa = {
  mes: '2026-11',
  sesiones: [
    { sesionId: 's1', fechaHora: '2026-11-03T14:00:00.000Z', coacheeId: 'c1', coacheeNombre: 'Ana Pérez', estado: 'realizada' },
    { sesionId: 's2', fechaHora: '2026-11-03T18:00:00.000Z', coacheeId: 'c2', coacheeNombre: 'Beto Díaz', estado: 'no_asistio' },
    { sesionId: 's3', fechaHora: '2026-11-20T14:00:00.000Z', coacheeId: 'c1', coacheeNombre: 'Ana Pérez', estado: 'por_confirmar' },
  ],
  totales: { realizada: 1, no_asistio: 1, confirmada: 0, por_confirmar: 1, total: 3 },
}

describe('Empresa CalendarioView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  it('lists the month sessions grouped by day with their estado and totals', async () => {
    vi.mocked(getCalendarizacionEmpresa).mockResolvedValue(datos)
    const wrapper = mount(CalendarioView, { global: { plugins: [router] } })
    await flushPromises()

    const resumen = wrapper.find('ul[aria-label="Resumen del mes"]').text()
    expect(resumen).toContain('Total: 3')
    expect(resumen).toContain('Realizada: 1')
    expect(resumen).toContain('No asistió: 1')
    expect(resumen).not.toContain('Confirmada')
    expect(wrapper.text()).toContain('Ana Pérez')
    expect(wrapper.text()).toContain('Beto Díaz')
    expect(wrapper.findAll('section')).toHaveLength(2)
  })

  it('shows an empty state when the month has no sessions', async () => {
    vi.mocked(getCalendarizacionEmpresa).mockResolvedValue({
      mes: '2026-11',
      sesiones: [],
      totales: { realizada: 0, no_asistio: 0, confirmada: 0, por_confirmar: 0, total: 0 },
    })
    const wrapper = mount(CalendarioView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.text()).toContain('Sin sesiones este mes')
  })

  it('asks the previous month when going back', async () => {
    vi.mocked(getCalendarizacionEmpresa).mockResolvedValue(datos)
    const wrapper = mount(CalendarioView, { global: { plugins: [router] } })
    await flushPromises()
    const primero = vi.mocked(getCalendarizacionEmpresa).mock.calls[0][0]

    await wrapper.find('button[aria-label="Mes anterior"]').trigger('click')
    await flushPromises()

    const segundo = vi.mocked(getCalendarizacionEmpresa).mock.calls[1][0]
    expect(segundo).not.toBe(primero)
    expect(segundo < primero).toBe(true)
  })
})
