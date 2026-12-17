import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SesionesView from './SesionesView.vue'
import type { Sesion } from '../../api/sesiones'
import { inicioDeSemana } from '../../lib/dateRange'

vi.mock('../../api/sesiones', async () => {
  const actual = await vi.importActual<typeof import('../../api/sesiones')>('../../api/sesiones')
  return {
    ...actual,
    getMisSesiones: vi.fn(),
    guardarPostSesion: vi.fn(),
    guardarCompromisos: vi.fn(),
    publicarPostSesion: vi.fn(),
    solicitarReagendamiento: vi.fn(),
    confirmarSesion: vi.fn(),
    getMisReagendamientos: vi.fn(),
  }
})

import {
  getMisSesiones,
  solicitarReagendamiento,
  confirmarSesion,
  getMisReagendamientos,
  guardarPostSesion,
  guardarCompromisos,
  publicarPostSesion,
} from '../../api/sesiones'

vi.mock('../../api/disponibilidad', () => ({
  getSlotsLibres: vi.fn(),
}))
vi.mock('../../api/solicitudes-sesion', () => ({
  crearSolicitudSesion: vi.fn(),
  getMisSolicitudesSesion: vi.fn().mockResolvedValue([]),
  resolverContrapropuesta: vi.fn(),
}))

import { getSlotsLibres } from '../../api/disponibilidad'
import { crearSolicitudSesion, getMisSolicitudesSesion, resolverContrapropuesta } from '../../api/solicitudes-sesion'

vi.mock('../../api/ciclos', () => ({
  getMiCicloActual: vi.fn().mockResolvedValue(null),
}))
import { getMiCicloActual } from '../../api/ciclos'

vi.mock('../../api/planesDesarrollo', () => ({
  getOwnPlan: vi.fn().mockResolvedValue({ objetivoGeneral: null }),
}))
import { getOwnPlan } from '../../api/planesDesarrollo'

const ruta = vi.hoisted(() => ({ query: {} as Record<string, string> }))
vi.mock('vue-router', async () => ({
  ...(await vi.importActual<typeof import('vue-router')>('vue-router')),
  useRoute: () => ruta,
}))

vi.mock('../../lib/notify', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
  confirmDialog: vi.fn(),
}))
import { notifySuccess, confirmDialog } from '../../lib/notify'

const sesionPasadaSinPublicar: Sesion = {
  id: 's1',
  coacheeId: 'coachee-1',
  fechaHora: '2020-01-01T00:00:00.000Z',
  linkVideollamada: null,
  resumenCompartido: 'Buena sesión',
  confirmada: true,
  postSesion: null,
}

const sesionPasadaPublicada: Sesion = {
  id: 's2',
  coacheeId: 'coachee-1',
  fechaHora: '2020-02-01T00:00:00.000Z',
  linkVideollamada: null,
  resumenCompartido: null,
  confirmada: true,
  postSesion: {
    id: 'p2',
    sesionId: 's2',
    aprendizaje: 'Aprendí mucho',
    utilidad: 5,
    cercaniaObjetivo: 8,
    recomendacion: null,
    temasProximaSesion: null,
    publicada: true,
    createdAt: '2020-02-01T00:00:00.000Z',
    updatedAt: '2020-02-01T00:00:00.000Z',
  },
}

const sesionFutura: Sesion = {
  id: 's3',
  coacheeId: 'coachee-1',
  fechaHora: '2999-01-01T00:00:00.000Z',
  linkVideollamada: 'https://meet.example.com/x',
  resumenCompartido: null,
  confirmada: false,
  postSesion: null,
}

// La reflexión es un asistente de 4 pasos: "Publicar" solo aparece en el último.
async function publicarDesdeElUltimoPaso(wrapper: ReturnType<typeof mount>) {
  for (let i = 0; i < 3; i++) {
    await wrapper.findAll('button').find((b) => b.text() === 'Siguiente')!.trigger('click')
  }
  await wrapper.findAll('button').find((b) => b.text() === 'Publicar')!.trigger('click')
}

describe('SesionesView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    ruta.query = {}
    vi.mocked(guardarCompromisos).mockReset()
    vi.mocked(getMisSesiones).mockReset()
    vi.mocked(getMisReagendamientos).mockReset().mockResolvedValue([])
    vi.mocked(guardarPostSesion).mockReset()
    vi.mocked(publicarPostSesion).mockReset()
    vi.mocked(confirmDialog).mockReset()
    vi.mocked(notifySuccess).mockReset()
    vi.mocked(getSlotsLibres).mockReset().mockResolvedValue([])
    vi.mocked(crearSolicitudSesion).mockReset()
    vi.mocked(getMisSolicitudesSesion).mockReset().mockResolvedValue([])
    vi.mocked(resolverContrapropuesta).mockReset()
    vi.mocked(confirmarSesion).mockReset()
  })

  it('shows an editable post-sesión form for a past session without a published post-sesión', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionPasadaSinPublicar])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).toContain('Realizada')
    expect(wrapper.find('textarea').exists()).toBe(true)
    expect(wrapper.text()).toContain('Tu reflexión · paso 1 de 4')
  })

  it('shows a read-only summary once the post-sesión is published', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionPasadaPublicada])

    const wrapper = mount(SesionesView)
    await flushPromises()

    // Solo queda editable el cuadro de compromisos.
    expect(wrapper.findAll('textarea')).toHaveLength(1)
    expect(wrapper.find('textarea[data-compromisos]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Aprendí mucho')
    expect(wrapper.text()).toContain('5/5')
  })

  it('keeps only the most recent past session open and lets the coachee toggle the others', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([
      { ...sesionPasadaSinPublicar, id: 'reciente', fechaHora: '2020-02-01T10:00:00.000Z' },
      { ...sesionPasadaSinPublicar, id: 'antigua', fechaHora: '2020-01-01T10:00:00.000Z' },
    ])

    const wrapper = mount(SesionesView)
    await flushPromises()

    const botones = wrapper.findAll('button[aria-expanded]')
    expect(botones.map((b) => b.attributes('aria-expanded'))).toEqual(['true', 'false'])

    await botones[1].trigger('click')
    expect(wrapper.findAll('button[aria-expanded]')[1].attributes('aria-expanded')).toBe('true')
  })

  it('does not show a post-sesión form for a future session', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionFutura])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.find('section[aria-label="Próximas sesiones"] li').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Realizada')
    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.find('a[href="https://meet.example.com/x"]').exists()).toBe(true)
  })

  it('lets the coachee confirm attendance for an unconfirmed future session', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionFutura])
    vi.mocked(confirmarSesion).mockResolvedValue({ ...sesionFutura, confirmada: true })

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).not.toContain('Confirmada')
    const confirmarBtn = wrapper.findAll('button').find((b) => b.text() === 'Confirmar asistencia')!
    await confirmarBtn.trigger('click')
    await flushPromises()

    expect(confirmarSesion).toHaveBeenCalledWith('s3')
    expect(wrapper.text()).toContain('Confirmada')
    expect(wrapper.findAll('button').find((b) => b.text() === 'Confirmar asistencia')).toBeUndefined()
  })

  it('shows "Confirmada" instead of the button for an already confirmed session', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionFutura, confirmada: true }])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).toContain('Confirmada')
    expect(wrapper.findAll('button').find((b) => b.text() === 'Confirmar asistencia')).toBeUndefined()
  })

  it('lets the coachee request a reschedule for a future session', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionFutura])
    vi.mocked(solicitarReagendamiento).mockResolvedValue({
      id: 'sol-1',
      sesionId: 's3',
      coacheeId: 'coachee-1',
      motivo: 'tengo un viaje',
      estado: 'pendiente',
      createdAt: '2999-01-01T00:00:00.000Z',
    })

    const wrapper = mount(SesionesView)
    await flushPromises()

    const buttons = wrapper.findAll('button')
    const solicitarBtn = buttons.find((b) => b.text() === 'Solicitar reagendamiento')
    expect(solicitarBtn).toBeTruthy()
    await solicitarBtn!.trigger('click')
    await flushPromises()

    const modal = new DOMWrapper(document.body)
    const textarea = modal.find('textarea')
    expect(textarea.exists()).toBe(true)
    await textarea.setValue('tengo un viaje')

    const enviarBtn = modal.findAll('button').find((b) => b.text() === 'Enviar')
    await enviarBtn!.trigger('click')
    await flushPromises()

    expect(solicitarReagendamiento).toHaveBeenCalledWith('s3', 'tengo un viaje')
  })

  it('lets the coachee request an available slot', async () => {
    // Un martes 13:00 de la semana actual — DisponibilidadCalendar arranca mostrando la
    // semana de "hoy", así que el slot debe caer dentro de ese rango para renderizarse.
    const slot = inicioDeSemana()
    slot.setDate(slot.getDate() + 1)
    slot.setHours(13, 0, 0, 0)
    const slotIso = slot.toISOString()

    ruta.query = { tab: 'solicitar' }
    vi.mocked(getMisSesiones).mockResolvedValue([])
    vi.mocked(getSlotsLibres).mockResolvedValue([slotIso])
    vi.mocked(crearSolicitudSesion).mockResolvedValue({
      id: 'req-1',
      coacheeId: 'coachee-1',
      fechaHoraPropuesta: slotIso,
      motivo: null,
      estado: 'pendiente',
      respuestaCoach: null,
      fechaHoraContrapropuesta: null,
      linkVideollamada: null,
      sesionCreadaId: null,
      createdAt: slotIso,
      resolvedAt: null,
    })

    const wrapper = mount(SesionesView)
    await flushPromises()

    const slotBtn = wrapper.find('button[aria-label^="Pedir la hora de"]')
    expect(slotBtn.exists()).toBe(true)
    await slotBtn.trigger('click')
    await flushPromises()

    const modal = new DOMWrapper(document.body)
    const enviarBtn = modal.findAll('button').find((b) => b.text() === 'Solicitar esta hora')
    await enviarBtn!.trigger('click')
    await flushPromises()

    expect(crearSolicitudSesion).toHaveBeenCalledWith(slotIso, undefined)
  })

  it('lists the next sessions in order, three at most until the coachee asks for all', async () => {
    const futuras: Sesion[] = ['2999-04', '2999-01', '2999-03', '2999-02'].map((m, i) => ({
      ...sesionFutura,
      id: `f${i}`,
      fechaHora: `${m}-10T15:00:00.000Z`,
      confirmada: m === '2999-01',
    }))
    vi.mocked(getMisSesiones).mockResolvedValue([sesionPasadaPublicada, ...futuras])
    vi.mocked(getMiCicloActual).mockResolvedValueOnce({ totalSesiones: 8, sesionesRealizadas: 3, sesionesRestantes: 5 } as never)

    const wrapper = mount(SesionesView)
    await flushPromises()

    const resumen = wrapper.find('section[aria-label="Próximas sesiones"]')
    const horas = Object.fromEntries(
      resumen.findAll('[data-testid="horas-ciclo"] dl > div').map((d) => [d.find('dt').text(), d.find('dd').text()]),
    )
    expect(horas).toEqual({
      Contratadas: '8 h',
      Realizadas: '3 h',
      Agendadas: '4 h',
      'Libres para agendar': '1 h',
    })
    expect(resumen.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('3')
    const filas = resumen.findAll('li').map((li) => li.text())
    expect(filas).toHaveLength(3)
    expect(filas[0]).toContain('ene')
    expect(filas[0]).toContain('Confirmada')
    expect(filas[2]).toContain('mar')

    await resumen.findAll('button').find((b) => b.text() === 'Ver todas (4)')!.trigger('click')
    expect(resumen.findAll('li')).toHaveLength(4)
  })

  it('keeps the availability calendar out of the main view, in its own "Solicitar sesión" tab', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionPasadaPublicada])

    const wrapper = mount(SesionesView)
    await flushPromises()
    expect(getSlotsLibres).not.toHaveBeenCalled()

    await wrapper.findAll('[role="tab"]').find((t) => t.text() === 'Solicitar sesión')!.trigger('click')
    await flushPromises()
    expect(getSlotsLibres).toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Aprendí mucho')
  })

  it('shows the general objective at hand, also next to the self-assessment', async () => {
    vi.mocked(getOwnPlan).mockResolvedValueOnce({ objetivoGeneral: 'Delegar mejor' } as never)
    vi.mocked(getMisSesiones).mockResolvedValue([sesionPasadaSinPublicar])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.find('details').text()).toContain('Delegar mejor')
    expect(wrapper.text()).toContain('Tu objetivo: Delegar mejor')
  })

  it('saves the commitments of an already published session', async () => {
    const publicada = { ...sesionPasadaPublicada, postSesion: { ...sesionPasadaPublicada.postSesion!, compromisos: 'Leer capítulo 1' } }
    vi.mocked(getMisSesiones).mockResolvedValue([publicada])
    vi.mocked(guardarCompromisos).mockResolvedValue({ ...publicada.postSesion, compromisos: 'Leer capítulo 2' })

    const wrapper = mount(SesionesView)
    await flushPromises()
    const cuadro = wrapper.find<HTMLTextAreaElement>('textarea[data-compromisos]')
    expect(cuadro.element.value).toBe('Leer capítulo 1')
    await cuadro.setValue('Leer capítulo 2')
    await wrapper.findAll('button').find((b) => b.text() === 'Guardar compromisos')!.trigger('click')
    await flushPromises()

    expect(guardarCompromisos).toHaveBeenCalledWith('s2', 'Leer capítulo 2')
    expect(notifySuccess).toHaveBeenCalledWith('Compromisos guardados')
    expect(wrapper.text()).toContain('Aprendí mucho')
  })

  it('shows "Solicitud pendiente" and disables the reschedule button while a request is pending', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionFutura }])
    vi.mocked(getMisReagendamientos).mockResolvedValue([
      {
        id: 'r1',
        sesionId: 's3',
        estado: 'pendiente',
        motivo: null,
        respuestaCoach: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        resolvedAt: null,
      },
    ])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).toContain('Solicitud pendiente')
    const btn = wrapper.findAll('button').find((b) => b.text() === 'Solicitar reagendamiento')!
    expect(btn.attributes('disabled')).toBeDefined()
  })

  it('keeps the reschedule button enabled when the previous request was already resolved', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionFutura }])
    vi.mocked(getMisReagendamientos).mockResolvedValue([
      {
        id: 'r1',
        sesionId: 's3',
        estado: 'resuelta',
        motivo: null,
        respuestaCoach: 'ok',
        createdAt: '2026-01-01T00:00:00.000Z',
        resolvedAt: '2026-01-02T00:00:00.000Z',
      },
    ])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).not.toContain('Solicitud pendiente')
    const btn = wrapper.findAll('button').find((b) => b.text() === 'Solicitar reagendamiento')!
    expect(btn.attributes('disabled')).toBeUndefined()
  })

  it('does not publish without the required fields and shows inline errors', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([sesionPasadaSinPublicar])

    const wrapper = mount(SesionesView)
    await flushPromises()
    await publicarDesdeElUltimoPaso(wrapper)
    await flushPromises()

    expect(confirmDialog).not.toHaveBeenCalled()
    expect(publicarPostSesion).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Cuéntanos tu aprendizaje principal.')
    expect(wrapper.text()).toContain('Elige qué tan útil fue la sesión.')
    expect(wrapper.text()).toContain('Elige qué tan cerca estás de tu objetivo.')
  })

  it('asks for confirmation before publishing, saves the draft first and notifies', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionPasadaSinPublicar, id: 's9' }])
    vi.mocked(confirmDialog).mockResolvedValue(true)
    const publicada = { ...sesionPasadaPublicada.postSesion!, sesionId: 's9', aprendizaje: 'Mi aprendizaje', utilidad: 4, cercaniaObjetivo: 7 }
    vi.mocked(guardarPostSesion).mockResolvedValue({ ...publicada, publicada: false })
    vi.mocked(publicarPostSesion).mockResolvedValue(publicada)

    const wrapper = mount(SesionesView)
    await flushPromises()
    await wrapper.find('textarea').setValue('Mi aprendizaje')
    // Los botones van de mayor a menor: utilidad 4 es el 2.º y cercanía 7 el 4.º.
    await wrapper.find('[role="group"][aria-label^="Utilidad"] button:nth-child(2)').trigger('click')
    await wrapper.find('[role="group"][aria-label^="Qué tan cerca"] button:nth-child(4)').trigger('click')
    await publicarDesdeElUltimoPaso(wrapper)
    await flushPromises()

    expect(confirmDialog).toHaveBeenCalled()
    expect(guardarPostSesion).toHaveBeenCalledWith('s9', expect.objectContaining({ aprendizaje: 'Mi aprendizaje', utilidad: 4, cercaniaObjetivo: 7 }))
    expect(publicarPostSesion).toHaveBeenCalledWith('s9')
    expect(notifySuccess).toHaveBeenCalledWith('Post-sesión publicada')
    expect(wrapper.text()).toContain('Utilidad: 4/5')
  })

  it('does not publish without the aprendizaje even if the ratings are there', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionPasadaSinPublicar, id: 's6' }])

    const wrapper = mount(SesionesView)
    await flushPromises()
    await wrapper.find('[role="group"][aria-label^="Utilidad"] button:nth-child(1)').trigger('click')
    await wrapper.find('[role="group"][aria-label^="Qué tan cerca"] button:nth-child(1)').trigger('click')
    await publicarDesdeElUltimoPaso(wrapper)
    await flushPromises()

    expect(wrapper.text()).toContain('Cuéntanos tu aprendizaje principal.')
    expect(publicarPostSesion).not.toHaveBeenCalled()
  })

  it('does not publish when the coachee cancels the confirmation', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionPasadaSinPublicar, id: 's8' }])
    vi.mocked(confirmDialog).mockResolvedValue(false)

    const wrapper = mount(SesionesView)
    await flushPromises()
    await wrapper.find('textarea').setValue('Algo')
    await wrapper.find('[role="group"][aria-label^="Utilidad"] button:nth-child(2)').trigger('click')
    await wrapper.find('[role="group"][aria-label^="Qué tan cerca"] button:nth-child(3)').trigger('click')
    await publicarDesdeElUltimoPaso(wrapper)
    await flushPromises()

    expect(publicarPostSesion).not.toHaveBeenCalled()
  })

  it('notifies when the draft is saved', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([{ ...sesionPasadaSinPublicar, id: 's7' }])
    vi.mocked(guardarPostSesion).mockResolvedValue({ ...sesionPasadaPublicada.postSesion!, publicada: false })

    const wrapper = mount(SesionesView)
    await flushPromises()
    await wrapper.findAll('button').find((b) => b.text() === 'Guardar borrador')!.trigger('click')
    await flushPromises()

    expect(notifySuccess).toHaveBeenCalledWith('Borrador guardado')
  })

  it('never renders "null/5" for a published post-sesión without ratings', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([
      { ...sesionPasadaPublicada, postSesion: { ...sesionPasadaPublicada.postSesion!, utilidad: null, cercaniaObjetivo: null } },
    ])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).not.toContain('null')
    expect(wrapper.text()).toContain('Utilidad: —')
  })

  it('shows an error state with retry when the sessions fail to load', async () => {
    vi.mocked(getMisSesiones).mockRejectedValueOnce(new Error('sin conexión'))
    vi.mocked(getMisSesiones).mockResolvedValueOnce([])

    const wrapper = mount(SesionesView)
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('sin conexión')

    await wrapper.findAll('button').find((b) => b.text() === 'Reintentar')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  const solicitudBase = {
    id: 'sol-1',
    coacheeId: 'coachee-1',
    fechaHoraPropuesta: '2999-03-01T13:00:00.000Z',
    motivo: null,
    respuestaCoach: null,
    fechaHoraContrapropuesta: null,
    linkVideollamada: null,
    sesionCreadaId: null,
    createdAt: '2999-01-01T00:00:00.000Z',
    resolvedAt: null,
  }

  it('shows a pending session request as "En espera"', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([])
    vi.mocked(getMisSolicitudesSesion).mockResolvedValue([{ ...solicitudBase, estado: 'pendiente' }])

    const wrapper = mount(SesionesView)
    await flushPromises()

    expect(wrapper.text()).toContain('Mis solicitudes de sesión')
    expect(wrapper.text()).toContain('En espera')
  })

  it('lets the coachee accept a time proposed by the coach', async () => {
    vi.mocked(getMisSesiones).mockResolvedValue([])
    vi.mocked(getMisSolicitudesSesion).mockResolvedValue([
      { ...solicitudBase, estado: 'contrapropuesta', fechaHoraContrapropuesta: '2999-03-02T13:00:00.000Z' },
    ])
    vi.mocked(resolverContrapropuesta).mockResolvedValue({ ...solicitudBase, estado: 'aprobada' })

    const wrapper = mount(SesionesView)
    await flushPromises()
    await wrapper.findAll('button').find((b) => b.text() === 'Aceptar')!.trigger('click')
    await flushPromises()

    expect(resolverContrapropuesta).toHaveBeenCalledWith('sol-1', true)
    expect(wrapper.text()).not.toContain('Mis solicitudes de sesión')
  })
})
