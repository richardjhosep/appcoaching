import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PortadaEmpresa from './PortadaEmpresa.vue'

const stub = { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } }
const kpis = { procesosTerminados: 0, procesosEnCurso: 2, tasaAsistencia: 100, satisfaccionPromedio: null }

describe('PortadaEmpresa', () => {
  it('muestra el saludo y solo las cifras que tienen dato', () => {
    const w = mount(PortadaEmpresa, { ...stub, props: { saludo: 'Buenas noches, Ferronor', kpis, proximaSesion: null, conAlerta: 0 } })
    expect(w.text()).toContain('Buenas noches, Ferronor')
    expect(w.text()).toContain('100%')
    expect(w.text()).not.toContain('Satisfacción')
    expect(w.text()).not.toContain('—')
  })

  it('con satisfacción la incluye, y con próxima sesión dice cuándo', () => {
    const w = mount(PortadaEmpresa, {
      ...stub,
      props: { saludo: 'Hola', kpis: { ...kpis, satisfaccionPromedio: 4.5 }, proximaSesion: new Date(Date.now() + 3_600_000).toISOString(), conAlerta: 0 },
    })
    expect(w.text()).toContain('4.5/5')
    expect(w.text()).toContain('La próxima sesión de tu equipo es')
  })

  it('avisa cuántas personas necesitan atención', () => {
    const w = mount(PortadaEmpresa, { ...stub, props: { saludo: 'Hola', kpis, proximaSesion: null, conAlerta: 2 } })
    expect(w.text()).toContain('2 personas necesitan tu atención')
  })
})
