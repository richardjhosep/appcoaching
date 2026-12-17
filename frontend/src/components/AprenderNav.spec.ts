import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AprenderNav from './AprenderNav.vue'

const items = [
  { key: 'quiz', label: 'Quiz', icon: 'quiz', detalle: '2 quizzes' },
  { key: 'flashcards', label: 'Flashcards', icon: 'flashcards', detalle: null },
]

describe('AprenderNav', () => {
  it('muestra título, nombres y el detalle solo cuando existe', () => {
    const w = mount(AprenderNav, { props: { titulo: 'Práctica', items, modelValue: 'quiz' } })
    expect(w.text()).toContain('Práctica')
    expect(w.text()).toContain('2 quizzes')
    expect(w.text()).not.toContain('0')
  })

  it('marca la tarjeta activa y emite al elegir otra', async () => {
    const w = mount(AprenderNav, { props: { titulo: 'Práctica', items, modelValue: 'quiz' } })
    const tabs = w.findAll('[role="tab"]')
    expect(tabs[0].attributes('aria-selected')).toBe('true')
    expect(tabs[1].attributes('aria-selected')).toBe('false')
    await tabs[1].trigger('click')
    expect(w.emitted('update:modelValue')![0]).toEqual(['flashcards'])
  })
})
