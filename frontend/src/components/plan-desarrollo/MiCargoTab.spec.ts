import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MiCargoTab from './MiCargoTab.vue'
import type { DescriptorVista } from '../../api/descriptorCargo'

vi.mock('../../api/descriptorCargo', async () => {
  const actual = await vi.importActual<typeof import('../../api/descriptorCargo')>('../../api/descriptorCargo')
  return { ...actual, getMiDescriptor: vi.fn(), autoevaluarResponsabilidad: vi.fn() }
})
vi.mock('../../lib/notify', () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }))

import { getMiDescriptor, autoevaluarResponsabilidad } from '../../api/descriptorCargo'

const niveles = { 1: 'Aún no lo hago', 2: 'A veces, con dificultad', 3: 'Lo hago con apoyo', 4: 'Lo hago de forma autónoma', 5: 'Lo hago y puedo enseñarlo a otros' }

const descriptor: DescriptorVista = {
  puesto: 'Jefe de Mantenimiento',
  codigo: 'MEJ-DC-RRHH-26',
  version: '04',
  mision: 'Administrar y planificar el área.',
  niveles,
  responsabilidades: [
    { id: 'r1', orden: 1, accion: 'Gestionar la flota', resultadoEsperado: 'Cumplir el programa', tareas: 'Planificar\nDefinir el plan', ultima: null, historial: [] },
    { id: 'r2', orden: 2, accion: 'Liderar al personal', resultadoEsperado: '', tareas: '', ultima: { nivel: 3, comentario: null, fecha: '2026-11-02T10:00:00.000Z' }, historial: [{ nivel: 3, comentario: null, fecha: '2026-11-02T10:00:00.000Z' }] },
  ],
}

describe('MiCargoTab', () => {
  beforeEach(() => vi.clearAllMocks())

  it('explains that the coach has not loaded the descriptor yet', async () => {
    vi.mocked(getMiDescriptor).mockResolvedValue(null)
    const wrapper = mount(MiCargoTab)
    await flushPromises()

    expect(wrapper.text()).toContain('Tu coach todavía no cargó tu descriptor de cargo')
  })

  it('lists the responsabilidades with their last autoevaluación', async () => {
    vi.mocked(getMiDescriptor).mockResolvedValue(descriptor)
    const wrapper = mount(MiCargoTab)
    await flushPromises()

    const texto = wrapper.text()
    expect(texto).toContain('Jefe de Mantenimiento')
    expect(texto).toContain('1. Gestionar la flota')
    expect(texto).toContain('2. Liderar al personal')
    expect(texto).toContain('Última: 3/5')
  })

  it('acordeón: se abre solo la responsabilidad sin evaluar y las otras muestran su nivel', async () => {
    vi.mocked(getMiDescriptor).mockResolvedValue(descriptor)
    const wrapper = mount(MiCargoTab)
    await flushPromises()

    const items = wrapper.findAll('ol > li > details')
    expect(items).toHaveLength(2)
    expect(items[0].attributes('open')).toBeDefined()
    expect(items[1].attributes('open')).toBeUndefined()
    expect(items[0].find('summary').text()).toContain('Sin evaluar')
    expect(items[1].find('summary').text()).toContain('3/5')
  })

  it('marca la última autoevaluación y muestra el comentario solo al elegir un nivel', async () => {
    vi.mocked(getMiDescriptor).mockResolvedValue(descriptor)
    const wrapper = mount(MiCargoTab)
    await flushPromises()

    expect(wrapper.text()).toContain('(última)')
    expect(wrapper.findAll('input[type="text"]')).toHaveLength(0)
    await wrapper.findAll('input[type="radio"]')[0].setValue(true)
    expect(wrapper.findAll('input[type="text"]')).toHaveLength(1)
  })

  it('keeps the save button disabled until a nivel is chosen, then records it and clears the form', async () => {
    vi.mocked(getMiDescriptor).mockResolvedValue(descriptor)
    vi.mocked(autoevaluarResponsabilidad).mockResolvedValue({
      ...descriptor,
      responsabilidades: [
        { ...descriptor.responsabilidades[0], ultima: { nivel: 4, comentario: 'Mejoré', fecha: '2026-12-13T10:00:00.000Z' }, historial: [{ nivel: 4, comentario: 'Mejoré', fecha: '2026-12-13T10:00:00.000Z' }] },
        descriptor.responsabilidades[1],
      ],
    })
    const wrapper = mount(MiCargoTab)
    await flushPromises()

    const guardar = () => wrapper.findAll('button').filter((b) => b.text().includes('Guardar autoevaluación'))[0]
    expect(guardar().attributes('disabled')).toBeDefined()

    await wrapper.findAll('input[type="radio"]')[3].setValue(true)
    await wrapper.findAll('input[type="text"]')[0].setValue('Mejoré')
    expect(guardar().attributes('disabled')).toBeUndefined()
    await guardar().trigger('click')
    await flushPromises()

    expect(autoevaluarResponsabilidad).toHaveBeenCalledWith('r1', { nivel: 4, comentario: 'Mejoré' })
    expect(wrapper.text()).toContain('Última: 4/5')
    expect(guardar().attributes('disabled')).toBeDefined()
  })
})
