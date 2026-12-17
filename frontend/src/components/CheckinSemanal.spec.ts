import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CheckinSemanal from './CheckinSemanal.vue'

vi.mock('../api/checkins', () => ({ getMisCheckins: vi.fn(), registrarCheckin: vi.fn(), compartirCheckins: vi.fn() }))
vi.mock('../lib/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }))
import { compartirCheckins, getMisCheckins, registrarCheckin } from '../api/checkins'

const ck = (id: string, valor: number) => ({ id, valor, createdAt: '2026-12-15T12:00:00Z' })

describe('CheckinSemanal', () => {
  beforeEach(() => {
    vi.mocked(getMisCheckins).mockReset().mockResolvedValue({ estaSemana: null, historial: [], compartido: false })
    vi.mocked(registrarCheckin).mockReset().mockResolvedValue(ck('n', 7))
  })

  it('muestra los 10 valores cuando aún no respondió esta semana', async () => {
    const w = mount(CheckinSemanal)
    await flushPromises()
    expect(w.findAll('button')).toHaveLength(10)
  })

  it('registra el valor elegido y pasa a mostrarlo', async () => {
    const w = mount(CheckinSemanal)
    await flushPromises()
    await w.findAll('button')[6].trigger('click')
    await flushPromises()

    expect(registrarCheckin).toHaveBeenCalledWith(7)
    expect(w.text()).toMatch(/7\s*de 10 esta semana/)
  })

  it('si ya respondió, muestra el valor y permite cambiarlo', async () => {
    vi.mocked(getMisCheckins).mockResolvedValue({ estaSemana: ck('a', 8), historial: [ck('a', 8)], compartido: false })
    const w = mount(CheckinSemanal)
    await flushPromises()
    expect(w.text()).toMatch(/8\s*de 10 esta semana/)
    await w.find('button').trigger('click')
    expect(w.findAll('button')).toHaveLength(10)
  })

  it('con detalle dibuja la evolución cuando hay al menos dos semanas', async () => {
    vi.mocked(getMisCheckins).mockResolvedValue({ estaSemana: null, historial: [ck('a', 5), ck('b', 8)], compartido: false })
    const w = mount(CheckinSemanal, { props: { detalle: true } })
    await flushPromises()
    expect(w.find('svg[role="img"]').attributes('aria-label')).toContain('5, 8')
  })

  it('si no carga, no muestra nada (no estorba la portada)', async () => {
    vi.mocked(getMisCheckins).mockRejectedValue(new Error('x'))
    const w = mount(CheckinSemanal)
    await flushPromises()
    expect(w.text()).toBe('')
  })

  it('permite compartir los check-ins con el coach (apagado por defecto)', async () => {
    vi.mocked(compartirCheckins).mockResolvedValue({ compartido: true })
    const w = mount(CheckinSemanal)
    await flushPromises()
    const caja = w.find('input[type="checkbox"]')
    expect((caja.element as HTMLInputElement).checked).toBe(false)
    expect(w.text()).toContain('Por defecto solo tú lo ves')

    await caja.trigger('change')
    await flushPromises()

    expect(compartirCheckins).toHaveBeenCalledWith(true)
    expect(w.text()).toContain('Tu coach también lo ve')
  })
})
