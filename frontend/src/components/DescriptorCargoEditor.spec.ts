import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import DescriptorCargoEditor from './DescriptorCargoEditor.vue'
import type { DescriptorVista } from '../api/descriptorCargo'

vi.mock('../api/descriptorCargo', async () => {
  const actual = await vi.importActual<typeof import('../api/descriptorCargo')>('../api/descriptorCargo')
  return { ...actual, getDescriptorDeCoachee: vi.fn(), guardarDescriptorDeCoachee: vi.fn() }
})
vi.mock('../lib/notify', () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }))

import { getDescriptorDeCoachee, guardarDescriptorDeCoachee } from '../api/descriptorCargo'
import { notifyError } from '../lib/notify'

const niveles = { 1: 'Aún no lo hago', 2: 'a', 3: 'b', 4: 'c', 5: 'd' }
const vacio = (): DescriptorVista => ({ puesto: null, codigo: null, version: null, mision: null, niveles, responsabilidades: [] })

describe('DescriptorCargoEditor', () => {
  beforeEach(() => vi.clearAllMocks())

  it('imports rows pasted from Excel and saves them in order', async () => {
    vi.mocked(getDescriptorDeCoachee).mockResolvedValue(null)
    vi.mocked(guardarDescriptorDeCoachee).mockResolvedValue({
      ...vacio(),
      responsabilidades: [
        { id: 'n1', orden: 1, accion: 'Gestionar la flota', resultadoEsperado: 'Cumplir', tareas: 'Planificar', ultima: null, historial: [] },
        { id: 'n2', orden: 2, accion: 'Liderar', resultadoEsperado: 'Controlar', tareas: 'Enseñar', ultima: null, historial: [] },
      ],
    })
    const wrapper = mount(DescriptorCargoEditor, { props: { coacheeId: 'c1' } })
    await flushPromises()

    await wrapper.findAll('button').find((b) => b.text() === 'Pegar desde Excel')!.trigger('click')
    await wrapper.find('textarea[aria-label="Tabla pegada desde Excel"]').setValue(
      'Gestionar la flota\tCumplir\tPlanificar\nLiderar\tControlar\tEnseñar',
    )
    await wrapper.findAll('button').find((b) => b.text() === 'Agregar filas')!.trigger('click')
    expect(wrapper.text()).toContain('Responsabilidades (2)')

    await wrapper.findAll('button').find((b) => b.text() === 'Guardar descriptor')!.trigger('click')
    await flushPromises()

    expect(guardarDescriptorDeCoachee).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({
        responsabilidades: [
          { id: undefined, accion: 'Gestionar la flota', resultadoEsperado: 'Cumplir', tareas: 'Planificar' },
          { id: undefined, accion: 'Liderar', resultadoEsperado: 'Controlar', tareas: 'Enseñar' },
        ],
      }),
    )
  })

  it('warns when the pasted text is not a table', async () => {
    vi.mocked(getDescriptorDeCoachee).mockResolvedValue(null)
    const wrapper = mount(DescriptorCargoEditor, { props: { coacheeId: 'c1' } })
    await flushPromises()

    await wrapper.findAll('button').find((b) => b.text() === 'Pegar desde Excel')!.trigger('click')
    await wrapper.find('textarea[aria-label="Tabla pegada desde Excel"]').setValue('\t\tsin acción')
    expect(wrapper.findAll('button').find((b) => b.text() === 'Agregar filas')!.attributes('disabled')).toBeUndefined()
    await wrapper.findAll('button').find((b) => b.text() === 'Agregar filas')!.trigger('click')

    expect(notifyError).toHaveBeenCalled()
  })

  it('keeps the id of existing rows (so their autoevaluaciones survive) and shows the coachee answer', async () => {
    vi.mocked(getDescriptorDeCoachee).mockResolvedValue({
      ...vacio(),
      puesto: 'Jefe de Turno',
      responsabilidades: [
        { id: 'r1', orden: 1, accion: 'Operar el turno', resultadoEsperado: '', tareas: '', ultima: { nivel: 1, comentario: null, fecha: '2026-12-01T10:00:00.000Z' }, historial: [] },
      ],
    })
    vi.mocked(guardarDescriptorDeCoachee).mockResolvedValue(vacio())
    const wrapper = mount(DescriptorCargoEditor, { props: { coacheeId: 'c1' } })
    await flushPromises()

    expect(wrapper.text()).toContain('Autoevaluación: 1/5 · Aún no lo hago')
    await wrapper.findAll('button').find((b) => b.text() === 'Guardar descriptor')!.trigger('click')
    await flushPromises()

    expect(guardarDescriptorDeCoachee).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ responsabilidades: [expect.objectContaining({ id: 'r1', accion: 'Operar el turno' })] }),
    )
  })
})
