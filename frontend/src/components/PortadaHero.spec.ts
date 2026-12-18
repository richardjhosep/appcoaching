import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PortadaHero from './PortadaHero.vue'

const base = { saludo: 'Buenos días, Ana', proximaSesion: null, tareasPendientes: 2, flashcardsParaHoy: 3, sesionesRealizadas: 4 }

describe('PortadaHero', () => {
  it('muestra el saludo y las cifras', () => {
    const w = mount(PortadaHero, { props: base })
    expect(w.text()).toContain('Buenos días, Ana')
    expect(w.findAll('li .cifra').map((d) => d.text())).toEqual(['2', '3', '4'])
  })
  it('sin sesión agendada ofrece pedir una', async () => {
    const w = mount(PortadaHero, { props: base })
    expect(w.text()).toContain('Aún no tienes una sesión agendada')
    await w.findAll('button').find((b) => b.text() === 'Pedir una sesión')!.trigger('click')
    expect(w.emitted('ver')![0]).toEqual(['solicitar'])
  })
  it('con sesión muestra cuándo es y el enlace a la videollamada', () => {
    const w = mount(PortadaHero, { props: { ...base, proximaSesion: { fechaHora: '2999-01-01T12:00:00.000Z', linkVideollamada: 'https://meet.example.com/x' } } })
    expect(w.text()).toContain('Tu próxima sesión es')
    expect(w.find('a[href="https://meet.example.com/x"]').text()).toContain('Ir a la videollamada')
  })
  it('aloja los slots de coach e imprimir dentro del bloque, y no los dibuja si no se pasan', () => {
    const sin = mount(PortadaHero, { props: base })
    expect(sin.text()).not.toContain('Tu coach')

    const con = mount(PortadaHero, {
      props: base,
      slots: { coach: '<span>Tu coach Fernando</span>', extra: '<a>Imprimir resumen</a>' },
    })
    expect(con.find('section').text()).toContain('Tu coach Fernando')
    expect(con.find('section').text()).toContain('Imprimir resumen')
  })
})
