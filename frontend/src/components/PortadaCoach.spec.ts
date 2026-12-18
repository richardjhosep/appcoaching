import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PortadaCoach from './PortadaCoach.vue'

const base = { saludo: 'Buenas noches, Fernando', proximaSesion: null, sesionesSemana: 3, coacheesPorAtender: 7, horasSemana: '3/17' }

describe('PortadaCoach', () => {
  it('muestra el saludo y los tres contadores', () => {
    const w = mount(PortadaCoach, { props: base })
    expect(w.text()).toContain('Buenas noches, Fernando')
    expect(w.findAll('li .cifra').map((d) => d.text())).toEqual(['3', '7', '3/17'])
  })

  it('sin sesión próxima lo dice y no ofrece videollamada', () => {
    const w = mount(PortadaCoach, { props: base })
    expect(w.text()).toContain('No tienes sesiones agendadas esta semana.')
    expect(w.text()).not.toContain('Ir a la videollamada')
  })

  it('con sesión próxima dice cuándo y con quién, y enlaza la videollamada', () => {
    const w = mount(PortadaCoach, {
      props: { ...base, proximaSesion: { fechaHora: new Date(Date.now() + 3_600_000).toISOString(), linkVideollamada: 'https://meet.example.com/x', coachee: 'Felipe Cortes' } },
    })
    expect(w.text()).toContain('Tu próxima sesión es')
    expect(w.text()).toContain('Felipe Cortes')
    expect(w.find('a[href="https://meet.example.com/x"]').text()).toContain('Ir a la videollamada')
  })

  it('emite el destino de cada acción y no muestra dinero', async () => {
    const w = mount(PortadaCoach, { props: base })
    const botones = w.findAll('button')
    await botones.find((b) => b.text() === 'Ver mi agenda')!.trigger('click')
    await botones.find((b) => b.text() === 'Nueva sesión')!.trigger('click')
    await botones.find((b) => b.text().includes('Coachees por atender'))!.trigger('click')
    expect(w.emitted('ver')!.map((e) => e[0])).toEqual(['agenda', 'nueva', 'atencion'])
    expect(w.text()).not.toContain('$')
  })

  it('aloja el buscador en su slot', () => {
    const w = mount(PortadaCoach, { props: base, slots: { buscador: '<input placeholder="Buscar un coachee…">' } })
    expect(w.find('input[placeholder="Buscar un coachee…"]').exists()).toBe(true)
  })
})
