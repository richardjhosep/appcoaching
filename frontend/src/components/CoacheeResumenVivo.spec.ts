import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CoacheeResumenVivo from './CoacheeResumenVivo.vue'
import type { Sesion } from '../api/sesiones'
import type { Ciclo } from '../api/ciclos'

const base = { coacheeId: 'c', linkVideollamada: null, resumenCompartido: null, confirmada: true, postSesion: null }
const futura = { ...base, id: 'f', fechaHora: new Date(Date.now() + 2 * 86_400_000).toISOString() } as Sesion
const pasada = {
  ...base, id: 'p', fechaHora: new Date(Date.now() - 7 * 86_400_000).toISOString(), acuerdos: 'Delegar el informe',
  postSesion: { temasProximaSesion: 'Cómo dar feedback' },
} as unknown as Sesion
const ciclo = { totalSesiones: 6, sesionesRealizadas: 2 } as Ciclo

describe('CoacheeResumenVivo', () => {
  it('muestra próxima sesión, avance y lo que quedó para retomar', () => {
    const w = mount(CoacheeResumenVivo, { props: { sesiones: [pasada, futura], ciclo } })
    expect(w.text()).toContain('Preparar sesión')
    expect(w.text()).toContain('de 6 sesiones')
    expect(w.text()).toContain('Cómo dar feedback')
    expect(w.find('[role=progressbar]').attributes('aria-valuenow')).toBe('2')
  })

  it('sin sesiones lo dice y ofrece agendar', async () => {
    const w = mount(CoacheeResumenVivo, { props: { sesiones: [], ciclo: null } })
    expect(w.text()).toContain('Sin sesión agendada.')
    expect(w.text()).toContain('Aún no hay sesiones realizadas.')
    await w.find('button').trigger('click')
    expect(w.emitted('preparar')).toHaveLength(1)
  })

  it('sin tema de próxima sesión cae a los acuerdos', () => {
    const w = mount(CoacheeResumenVivo, { props: { sesiones: [{ ...pasada, postSesion: null } as Sesion], ciclo: null } })
    expect(w.text()).toContain('Delegar el informe')
  })
})
