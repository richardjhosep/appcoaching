import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MovimientosSesionPanel from './MovimientosSesionPanel.vue'
import type { MovimientoSesion } from '../api/sesiones'

vi.mock('../api/sesiones', async () => {
  const actual = await vi.importActual<typeof import('../api/sesiones')>('../api/sesiones')
  return { ...actual, getMovimientosSesion: vi.fn() }
})

import { getMovimientosSesion } from '../api/sesiones'

const base: MovimientoSesion = {
  id: 'm1',
  sesionId: 's1',
  coacheeId: 'c1',
  coacheeNombre: 'Ana Pérez',
  tipo: 'reagendada',
  fechaAnterior: '2026-11-05T12:00:00.000Z',
  fechaNueva: '2026-11-07T14:00:00.000Z',
  motivo: 'Viaje de trabajo',
  origen: 'coachee',
  createdAt: '2026-11-04T10:00:00.000Z',
}

describe('MovimientosSesionPanel', () => {
  beforeEach(() => vi.clearAllMocks())

  it('asks for the given month and shows counts, motivo and who asked for each change', async () => {
    vi.mocked(getMovimientosSesion).mockResolvedValue([
      base,
      { ...base, id: 'm2', tipo: 'cancelada', fechaNueva: null, motivo: null, origen: 'coach', coacheeNombre: 'Beto Díaz', coacheeId: 'c2' },
    ])
    const wrapper = mount(MovimientosSesionPanel, { props: { mes: '2026-11' } })
    await flushPromises()

    expect(getMovimientosSesion).toHaveBeenCalledWith('2026-11', undefined)
    const texto = wrapper.text()
    expect(texto).toContain('1 reagendada')
    expect(texto).toContain('1 cancelada')
    expect(texto).toContain('Ana Pérez: 1, Beto Díaz: 1')
    expect(texto).toContain('Motivo: Viaje de trabajo')
    expect(texto).toContain('A pedido del coachee')
    expect(texto).toContain('Por el coach')
  })

  it('says so when there are no changes in the period', async () => {
    vi.mocked(getMovimientosSesion).mockResolvedValue([])
    const wrapper = mount(MovimientosSesionPanel, { props: { mes: '2026-11' } })
    await flushPromises()

    expect(wrapper.text()).toContain('Sin cambios de fecha en este período.')
  })

  it('scopes to one coachee and hides the name column', async () => {
    vi.mocked(getMovimientosSesion).mockResolvedValue([base])
    const wrapper = mount(MovimientosSesionPanel, { props: { coacheeId: 'c1' } })
    await flushPromises()

    expect(getMovimientosSesion).toHaveBeenCalledWith(undefined, 'c1')
    expect(wrapper.text()).not.toContain('Ana Pérez')
  })
})
