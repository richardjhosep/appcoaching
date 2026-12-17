import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DisponibilidadCalendar from './DisponibilidadCalendar.vue'

// Un jueves cualquiera a las 18:00 locales, dentro de la semana que se muestra por defecto o no:
// los tests de la lista no dependen de la semana porque la lista la arma el padre con `slots`.
const proxima = '2026-12-17T21:00:00.000Z'

describe('DisponibilidadCalendar', () => {
  it('muestra la tarjeta de próxima hora libre y emite al pedirla', async () => {
    const w = mount(DisponibilidadCalendar, { props: { slots: [], proxima } })
    expect(w.text()).toContain('Próxima hora libre de tu coach')
    await w.findAll('button').find((b) => b.text() === 'Pedir esta hora')!.trigger('click')
    expect(w.emitted('solicitar')![0]).toEqual([proxima])
  })

  it('sin próxima hora no muestra la tarjeta', () => {
    const w = mount(DisponibilidadCalendar, { props: { slots: [], proxima: null } })
    expect(w.text()).not.toContain('Próxima hora libre')
  })

  it('con la semana vacía avisa y ofrece ir a la siguiente (pidiendo otro rango)', async () => {
    const w = mount(DisponibilidadCalendar, { props: { slots: [] } })
    expect(w.text()).toContain('no tiene horas libres esta semana')
    const antes = w.emitted('cambio-semana')!.length
    await w.findAll('button').find((b) => b.text() === 'Ver la semana siguiente')!.trigger('click')
    expect(w.emitted('cambio-semana')!.length).toBe(antes + 1)
  })

  it('muestra el rango de la semana y empieza en vista Lista, con el calendario opcional', async () => {
    const w = mount(DisponibilidadCalendar, { props: { slots: [] } })
    expect(w.text()).toMatch(/\d+–\d+ de|\d+ \w+ – \d+ \w+/)
    expect(w.find('button[aria-pressed="true"]').text()).toBe('Lista')
    expect(w.text()).not.toContain('LUN')

    await w.findAll('button').find((b) => b.text() === 'Calendario')!.trigger('click')
    expect(w.text()).toContain('LUN')
    expect(w.find('button[aria-pressed="true"]').text()).toBe('Calendario')
  })
})
