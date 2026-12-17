import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import ReflexionPasos from './ReflexionPasos.vue'

const propsBase = () => ({
  form: reactive({ aprendizaje: '', utilidad: null as number | null, cercaniaObjetivo: null as number | null, recomendacion: '', temasProximaSesion: '' }),
  leyendasUtilidad: {},
  leyendasCercania: {},
})
const boton = (w: ReturnType<typeof mount>, texto: string) => w.findAll('button').find((b) => b.text() === texto)

describe('ReflexionPasos', () => {
  it('empieza en el paso 1 y avanza y retrocede', async () => {
    const w = mount(ReflexionPasos, { props: propsBase() })
    expect(w.text()).toContain('paso 1 de 4')
    expect(boton(w, 'Atrás')).toBeUndefined()
    expect(boton(w, 'Publicar')).toBeUndefined()

    await boton(w, 'Siguiente')!.trigger('click')
    expect(w.text()).toContain('paso 2 de 4')
    await boton(w, 'Atrás')!.trigger('click')
    expect(w.text()).toContain('paso 1 de 4')
  })

  it('"Publicar" solo está en el último paso y emite; "Guardar borrador" siempre', async () => {
    const w = mount(ReflexionPasos, { props: propsBase() })
    await boton(w, 'Guardar borrador')!.trigger('click')
    expect(w.emitted('borrador')).toHaveLength(1)

    for (let i = 0; i < 3; i++) await boton(w, 'Siguiente')!.trigger('click')
    expect(boton(w, 'Siguiente')).toBeUndefined()
    await boton(w, 'Publicar')!.trigger('click')
    expect(w.emitted('publicar')).toHaveLength(1)
  })

  it('el último paso resume lo escrito y avisa si falta algo', async () => {
    const props = propsBase()
    props.form.aprendizaje = 'Delegar es confiar'
    const w = mount(ReflexionPasos, { props })
    for (let i = 0; i < 3; i++) await boton(w, 'Siguiente')!.trigger('click')
    expect(w.text()).toContain('Delegar es confiar')
    expect(w.text()).toContain('Falta completar algo obligatorio')
  })

  it('al llegar un error de validación vuelve al paso que corresponde', async () => {
    const w = mount(ReflexionPasos, { props: propsBase() })
    for (let i = 0; i < 3; i++) await boton(w, 'Siguiente')!.trigger('click')
    await w.setProps({ errores: { utilidad: 'Elige qué tan útil fue la sesión.' } })
    await nextTick()
    expect(w.text()).toContain('paso 2 de 4')
    await w.setProps({ errores: { aprendizaje: 'Cuéntanos tu aprendizaje principal.', utilidad: 'x' } })
    await nextTick()
    expect(w.text()).toContain('paso 1 de 4')
  })
})
