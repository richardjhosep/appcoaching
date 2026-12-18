import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CicloStepper from './CicloStepper.vue'
import type { Ciclo } from '../api/ciclos'
import type { PlanDesarrollo } from '../api/planesDesarrollo'

const ciclo = (extra: Partial<Ciclo> = {}): Ciclo => ({
  id: 'c1',
  coacheeId: 'x',
  totalSesiones: 8,
  fechaApertura: '2026-09-01',
  fechaCierre: null,
  resultado: null,
  resumenReunionInicial: null,
  informeFinal: null,
  impactoNegocio: null,
  informePdfNombre: null,
  informePdfPath: null,
  sesionesRealizadas: 0,
  sesionesRestantes: 8,
  alertaPorVencer: false,
  ...extra,
})
const plan = (estado: string) => ({ estado }) as unknown as PlanDesarrollo

describe('CicloStepper', () => {
  it('indica el siguiente paso según la etapa actual, con la voz del coach', () => {
    const sinPlan = mount(CicloStepper, { props: { ciclo: ciclo(), plan: plan('sin_enviar') } })
    expect(sinPlan.text()).toContain('1 de 5 etapas completadas · 20%')
    expect(sinPlan.text()).toContain('Siguiente paso: El coachee todavía no envía su plan de desarrollo.')

    const sesiones = mount(CicloStepper, { props: { ciclo: ciclo({ sesionesRealizadas: 6 }), plan: plan('enviado') } })
    expect(sesiones.text()).toContain('6 de 8')
    expect(sesiones.text()).toContain('Faltan 2 sesiones para completar el ciclo.')
  })

  it('habla en segunda persona para el coachee', () => {
    const w = mount(CicloStepper, { props: { ciclo: ciclo(), plan: plan('cambios_solicitados'), audiencia: 'coachee' } })
    expect(w.text()).toContain('Tu coach pidió cambios: ajusta tu plan y vuelve a enviarlo.')
  })

  it('pide el informe y luego el cierre cuando las sesiones terminaron', () => {
    const base = { sesionesRealizadas: 8 }
    const informe = mount(CicloStepper, { props: { ciclo: ciclo(base), plan: plan('aprobado') } })
    expect(informe.text()).toContain('Falta redactar el informe final del ciclo.')
    const cierre = mount(CicloStepper, { props: { ciclo: ciclo({ ...base, informeFinal: 'listo' }), plan: plan('aprobado') } })
    expect(cierre.text()).toContain('Solo falta cerrar el ciclo.')
  })

  it('avisa que todo está completo cuando el ciclo cerró', () => {
    const w = mount(CicloStepper, {
      props: { ciclo: ciclo({ sesionesRealizadas: 8, informeFinal: 'ok', fechaCierre: '2026-12-01' }), plan: plan('aprobado') },
    })
    expect(w.text()).toContain('5 de 5 etapas completadas · 100%')
    expect(w.text()).toContain('Todas las etapas de este ciclo están completas.')
  })

  it('con navegable, cada etapa lleva a su pestaña', async () => {
    const w = mount(CicloStepper, { props: { ciclo: ciclo(), plan: plan('sin_enviar'), navegable: true } })
    const botones = w.findAll('button')
    expect(botones).toHaveLength(5)
    await botones[1]!.trigger('click')
    await botones[2]!.trigger('click')
    expect(w.emitted('ir')).toEqual([['plan'], ['sesiones']])

    const fijo = mount(CicloStepper, { props: { ciclo: ciclo(), plan: plan('sin_enviar') } })
    expect(fijo.findAll('button')).toHaveLength(0)
  })

  it('sin ciclo muestra el estado vacío', () => {
    const w = mount(CicloStepper, { props: { ciclo: null, plan: null } })
    expect(w.text()).toContain('Aún no hay un ciclo abierto')
  })
})
