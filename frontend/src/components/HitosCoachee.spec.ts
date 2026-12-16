import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import HitosCoachee from './HitosCoachee.vue'

describe('HitosCoachee', () => {
  it('distingue hitos logrados de pendientes', () => {
    const w = mount(HitosCoachee, {
      props: { hitos: [
        { id: 'a', titulo: 'Primera sesión', detalle: 'ok', logrado: true },
        { id: 'b', titulo: 'Constancia', detalle: 'Llevas 1 de 5 sesiones.', logrado: false },
      ] },
    })
    const items = w.findAll('li')
    expect(items.map((i) => i.attributes('data-logrado'))).toEqual(['true', 'false'])
    expect(items[1].text()).toContain('Llevas 1 de 5 sesiones.')
  })
})
