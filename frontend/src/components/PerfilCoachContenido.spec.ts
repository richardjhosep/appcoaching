import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PerfilCoachContenido from './PerfilCoachContenido.vue'
import type { PerfilCoach } from '../api/perfilCoach'

vi.mock('../api/perfilCoach', async () => {
  const actual = await vi.importActual<typeof import('../api/perfilCoach')>('../api/perfilCoach')
  return {
    ...actual,
    obtenerUrlFoto: vi.fn(),
    descargarCv: vi.fn(),
    descargarCertificacion: vi.fn(),
    obtenerUrlLogoExperiencia: vi.fn(),
  }
})

import { obtenerUrlFoto, obtenerUrlLogoExperiencia } from '../api/perfilCoach'

const perfilBase: PerfilCoach = {
  id: 'p1',
  coachUserId: 'u1',
  nombre: 'Fernando Ramos',
  titulo: 'Coach Ejecutivo',
  bio: 'Acompaño procesos de desarrollo de liderazgo.',
  linkedinUrl: 'https://www.linkedin.com/in/fernando',
  sitioWeb: 'https://fernandoramos.cl',
  instagramUrl: null,
  facebookUrl: null,
  youtubeUrl: null,
  telefono: '+56912345678',
  emailContacto: 'fernando@saltup.cl',
  metodologia: 'GROW y fortalezas.',
  fotoPath: null,
  fotoNombre: null,
  cvPath: 'cv-abc.pdf',
  cvNombre: 'CV Fernando.pdf',
  certificaciones: [
    { id: 'c1', nombre: 'ICF ACC', entidadEmisora: 'International Coach Federation', fecha: null, archivoPath: 'cert-1.pdf', archivoNombre: 'icf.pdf', createdAt: '2026-01-01T00:00:00.000Z' },
  ],
  experiencias: [
    {
      id: 'e1',
      empresa: 'Ferronor S.A.',
      cargo: 'Coach Ejecutivo',
      fechaInicio: '2022-01-01T00:00:00.000Z',
      fechaFin: null,
      descripcion: 'Acompañamiento a jefaturas de operaciones.',
      logoPath: null,
      logoNombre: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('PerfilCoachContenido', () => {
  beforeEach(() => {
    vi.mocked(obtenerUrlFoto).mockResolvedValue(null)
    vi.mocked(obtenerUrlLogoExperiencia).mockResolvedValue(null)
  })

  it('shows bio, metodología, contacto and certificaciones from the perfil', async () => {
    const wrapper = mount(PerfilCoachContenido, { props: { perfil: perfilBase } })
    await flushPromises()

    expect(wrapper.text()).toContain('Fernando Ramos')
    expect(wrapper.text()).toContain('Coach Ejecutivo')
    expect(wrapper.text()).toContain('Acompaño procesos de desarrollo de liderazgo.')
    expect(wrapper.text()).toContain('GROW y fortalezas.')
    expect(wrapper.text()).toContain('ICF ACC')
    expect(wrapper.text()).toContain('International Coach Federation')
    expect(wrapper.text()).toContain('fernando@saltup.cl')
    expect(wrapper.text()).toContain('LinkedIn')
    expect(wrapper.text()).toContain('Sitio web')
    expect(wrapper.text()).toContain('Coach Ejecutivo · Ferronor S.A.')
    expect(wrapper.text()).toContain('ene 2022 — actualidad')
    expect(wrapper.text()).toContain('Acompañamiento a jefaturas de operaciones.')
  })

  it('muestra 4 experiencias y despliega el resto con "Ver todas"', async () => {
    const exp = (i: number) => ({ ...perfilBase.experiencias![0], id: `e${i}`, empresa: `Empresa ${i}`, cargo: null })
    const wrapper = mount(PerfilCoachContenido, {
      props: { perfil: { ...perfilBase, experiencias: [1, 2, 3, 4, 5, 6].map(exp) } },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Empresa 4')
    expect(wrapper.text()).not.toContain('Empresa 5')
    await wrapper.findAll('button').find((b) => b.text() === 'Ver todas (6)')!.trigger('click')
    expect(wrapper.text()).toContain('Empresa 6')
    expect(wrapper.text()).toContain('Ver menos')
  })

  it('does not show the Experiencia section when the perfil has none', async () => {
    const wrapper = mount(PerfilCoachContenido, { props: { perfil: { ...perfilBase, experiencias: [] } } })
    await flushPromises()

    expect(wrapper.text()).not.toContain('Experiencia')
  })

  it('only shows the redes sociales links that are set', async () => {
    const wrapper = mount(PerfilCoachContenido, {
      props: { perfil: { ...perfilBase, instagramUrl: 'https://www.instagram.com/fernando', facebookUrl: null, youtubeUrl: null } },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Instagram')
    expect(wrapper.text()).not.toContain('Facebook')
    expect(wrapper.text()).not.toContain('YouTube')
  })

  it('shows empty-state copy when the perfil has no bio or certificaciones', async () => {
    const vacio: PerfilCoach = {
      ...perfilBase,
      bio: null,
      metodologia: null,
      linkedinUrl: null,
      sitioWeb: null,
      telefono: null,
      emailContacto: null,
      cvPath: null,
      certificaciones: [],
    }
    const wrapper = mount(PerfilCoachContenido, { props: { perfil: vacio } })
    await flushPromises()

    expect(wrapper.text()).toContain('Todavía no hay una presentación publicada.')
    expect(wrapper.text()).toContain('Sin certificaciones registradas todavía.')
  })

  it('renders the uploaded foto as an img when obtenerUrlFoto resolves a url', async () => {
    vi.mocked(obtenerUrlFoto).mockResolvedValue('blob:mock-url')
    const wrapper = mount(PerfilCoachContenido, {
      props: { perfil: { ...perfilBase, fotoPath: 'foto-abc.jpg' } },
    })
    await flushPromises()

    expect(wrapper.find('img').attributes('src')).toBe('blob:mock-url')
  })
})
