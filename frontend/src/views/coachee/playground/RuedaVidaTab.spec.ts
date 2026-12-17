import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import RuedaVidaTab from './RuedaVidaTab.vue'

vi.mock('../../../api/ruedaVida', () => ({ getMisRuedas: vi.fn(), registrarRueda: vi.fn() }))
vi.mock('../../../lib/notify', () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }))
// happy-dom no da layout real: se prueba lo que la pestaña le pasa al gráfico, no su dibujo.
vi.mock('../../../lib/echartsCore', () => ({
  VChart: { props: ['option'], template: '<div data-test="grafico" />' },
  ECHARTS_INIT_OPTIONS: {},
}))
import { getMisRuedas, registrarRueda } from '../../../api/ruedaVida'
import { notifyError } from '../../../lib/notify'

const AREAS = ['Salud', 'Familia', 'Pareja', 'Amistades', 'Carrera', 'Finanzas', 'Desarrollo personal', 'Ocio']
const puntajes = (n: number) => Object.fromEntries(AREAS.map((a) => [a, n]))
const rueda = (id: string, n: number, fecha: string) => ({ id, puntajes: puntajes(n), createdAt: fecha })

describe('RuedaVidaTab', () => {
  beforeEach(() => {
    vi.mocked(getMisRuedas).mockReset().mockResolvedValue({ areas: AREAS, ruedas: [] })
    vi.mocked(registrarRueda).mockReset().mockResolvedValue(rueda('n', 5, '2026-12-17T00:00:00Z'))
    vi.mocked(notifyError).mockReset()
  })

  it('muestra un control por cada área, partiendo de 5, y aún no dibuja la rueda', async () => {
    const w = mount(RuedaVidaTab)
    await flushPromises()
    expect(w.findAll('input[type="range"]')).toHaveLength(8)
    expect((w.find('input[type="range"]').element as HTMLInputElement).value).toBe('5')
    expect(w.find('[data-test="grafico"]').exists()).toBe(false)
    expect(w.text()).toContain('Cuando guardes tu primera rueda')
  })

  it('guarda los puntajes elegidos y pasa a dibujar la rueda', async () => {
    const w = mount(RuedaVidaTab)
    await flushPromises()
    await w.find('input[type="range"]').setValue('8')
    await w.find('form').trigger('submit')
    await flushPromises()

    expect(registrarRueda).toHaveBeenCalledWith(expect.objectContaining({ Salud: 8, Familia: 5 }))
    expect(w.find('[data-test="grafico"]').exists()).toBe(true)
  })

  it('parte desde la última rueda y compara con la anterior', async () => {
    vi.mocked(getMisRuedas).mockResolvedValue({
      areas: AREAS,
      ruedas: [rueda('b', 7, '2026-12-17T12:00:00Z'), rueda('a', 5, '2026-12-01T12:00:00Z')],
    })
    const w = mount(RuedaVidaTab)
    await flushPromises()

    expect((w.find('input[type="range"]').element as HTMLInputElement).value).toBe('7')
    expect(w.text()).toContain('Salud +2')
    expect(w.text()).toContain('2 mediciones guardadas')
  })

  it('si no puede guardar, avisa y no dibuja nada nuevo', async () => {
    vi.mocked(registrarRueda).mockRejectedValue(new Error('sin red'))
    const w = mount(RuedaVidaTab)
    await flushPromises()
    await w.find('form').trigger('submit')
    await flushPromises()

    expect(notifyError).toHaveBeenCalled()
    expect(w.find('[data-test="grafico"]').exists()).toBe(false)
  })
})
