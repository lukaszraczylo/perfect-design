import { afterEach, describe, expect, it } from 'vitest'
import { hasModifier, isRtl } from './direction'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('isRtl', () => {
  it('reads the direction of the element, inherited or its own', () => {
    document.body.innerHTML = '<div style="direction: rtl"><p id="in"></p><p id="own" style="direction: ltr"></p></div>'
    expect(isRtl(document.getElementById('in'))).toBe(true)
    expect(isRtl(document.getElementById('own'))).toBe(false)
  })

  it.each([null, undefined])('is false without an element (%s)', (el) => {
    expect(isRtl(el)).toBe(false)
  })
})

describe('hasModifier', () => {
  it.each(['altKey', 'ctrlKey', 'metaKey'] as const)('is true for %s', (key) => {
    expect(hasModifier(new KeyboardEvent('keydown', { key: 'ArrowLeft', [key]: true }))).toBe(true)
  })

  it('is false for a plain key and for Shift', () => {
    expect(hasModifier(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))).toBe(false)
    expect(hasModifier(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }))).toBe(false)
  })
})
