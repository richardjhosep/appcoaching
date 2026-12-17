import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MisCompromisosCard from './MisCompromisosCard.vue'

vi.mock('../api/compromisos', () => ({ marcarCompromiso: vi.fn() }))
vi.mock('../lib/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }))
import { marcarCompromiso } from '../api/compromisos'
import { notifyError } from '../lib/notify'

const c = (id: string, texto: string) => ({ id, sesionId: 's1', texto, cumplidoEn: null, createdAt: '2026-12-01T00:00:00Z' })

describe('MisCompromisosCard', () => {
  beforeEach(() => {
    vi.mocked(marcarCompromiso).mockReset().mockResolvedValue(c('a', 'x'))
    vi.mocked(notifyError).mockReset()
  })

  it('sin compromisos invita a anotarlos después de una sesión', () => {
    const w = mount(MisCompromisosCard, { props: { abiertos: [], cumplidos: 0 } })
    expect(w.text()).toContain('Después de cada sesión')
  })

  it('con todo cumplido celebra con sobriedad', () => {
    const w = mount(MisCompromisosCard, { props: { abiertos: [], cumplidos: 2 } })
    expect(w.text()).toContain('Llevas 2 compromisos cumplidos')
  })

  it('marca un compromiso como cumplido, lo quita de la lista y avisa', async () => {
    const w = mount(MisCompromisosCard, { props: { abiertos: [c('a', 'Hablar con Eduardo'), c('b', 'Delegar')], cumplidos: 0 } })
    await w.find('button[aria-label="Marcar como cumplido: Hablar con Eduardo"]').trigger('click')
    await flushPromises()

    expect(marcarCompromiso).toHaveBeenCalledWith('a', true)
    expect(w.text()).not.toContain('Hablar con Eduardo')
    expect(w.text()).toContain('Delegar')
    expect(w.emitted('cumplido')).toHaveLength(1)
  })

  it('si falla, deja el compromiso y muestra el error', async () => {
    vi.mocked(marcarCompromiso).mockRejectedValue(new Error('sin red'))
    const w = mount(MisCompromisosCard, { props: { abiertos: [c('a', 'Hablar con Eduardo')], cumplidos: 0 } })
    await w.find('button').trigger('click')
    await flushPromises()

    expect(w.text()).toContain('Hablar con Eduardo')
    expect(notifyError).toHaveBeenCalled()
    expect(w.emitted('cumplido')).toBeUndefined()
  })
})
