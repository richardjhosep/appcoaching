import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AvisosAutomaticosPanel from './AvisosAutomaticosPanel.vue'
import type { ParametroConfiguracion } from '../api/configuracion'

const aviso = (clave: string, valor: string, estado: boolean): ParametroConfiguracion => ({
  id: clave,
  grupo: 'AVISOS_AUTOMATICOS',
  clave,
  valor,
  estado,
  createdAt: '2026-12-17T00:00:00Z',
  updatedAt: '2026-12-17T00:00:00Z',
})

describe('AvisosAutomaticosPanel', () => {
  it('lista cada aviso con su nombre y su descripción', () => {
    const w = mount(AvisosAutomaticosPanel, {
      props: { avisos: [aviso('resumen_semanal', 'Resumen semanal: un correo los lunes.', false)] },
    })
    expect(w.text()).toContain('Resumen semanal')
    expect(w.text()).toContain('un correo los lunes.')
    expect(w.text()).toContain('Inactivo')
    expect(w.text()).not.toContain('Hay avisos encendidos')
  })

  it('advierte cuando hay avisos encendidos', () => {
    const w = mount(AvisosAutomaticosPanel, {
      props: { avisos: [aviso('recordatorio_sesion', 'Recordatorio de sesión: avisa antes.', true)] },
    })
    expect(w.text()).toContain('Hay avisos encendidos')
    expect(w.text()).toContain('Activo')
  })

  it('emite el aviso al accionar el interruptor', async () => {
    const a = aviso('recordatorio_compromisos', 'Recordatorio de compromisos: pregunta.', false)
    const w = mount(AvisosAutomaticosPanel, { props: { avisos: [a] } })
    await w.find('button').trigger('click')
    expect(w.emitted('cambiar')![0]).toEqual([a])
  })
})
