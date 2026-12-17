import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BienvenidaCoachee from './BienvenidaCoachee.vue'

const montar = () => mount(BienvenidaCoachee, { props: { nombre: 'Ana' }, global: { stubs: { teleport: true } } })

describe('BienvenidaCoachee', () => {
  it('recorre los 3 pasos y al final ofrece tres caminos', async () => {
    const w = montar()
    expect(w.text()).toContain('Te damos la bienvenida, Ana')
    expect(w.text()).toContain('Paso 1 de 3')

    await w.findAll('button').find((b) => b.text() === 'Siguiente')!.trigger('click')
    expect(w.text()).toContain('Tu información es tuya')

    await w.findAll('button').find((b) => b.text() === 'Siguiente')!.trigger('click')
    expect(w.text()).toContain('Paso 3 de 3')
    expect(w.text()).toContain('Completar mi perfil')
  })

  it('emite el destino elegido y permite cerrar', async () => {
    const w = montar()
    await w.findAll('button').find((b) => b.text() === 'Siguiente')!.trigger('click')
    await w.findAll('button').find((b) => b.text() === 'Siguiente')!.trigger('click')

    await w.findAll('button').find((b) => b.text() === 'Ver mi plan de desarrollo')!.trigger('click')
    expect(w.emitted('ir')![0]).toEqual(['plan'])

    await w.findAll('button').find((b) => b.text() === 'Explorar por mi cuenta')!.trigger('click')
    expect(w.emitted('cerrar')).toHaveLength(1)
  })
})
