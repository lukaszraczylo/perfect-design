import { describe, expect, it } from 'vitest'
import { matchesAccept } from './accept'

const file = (name: string, type = '') => new File(['x'], name, { type })

describe('matchesAccept', () => {
  it.each([
    ['photo.png', 'image/png', 'image/*', true],
    ['photo.PNG', '', '.png', true],
    ['notes.txt', 'text/plain', 'image/*, .TXT', true],
    ['notes.txt', 'text/plain', 'text/plain', true],
    ['notes.txt', 'text/plain', 'image/*,.pdf', false],
    ['notes', '', 'text/plain', false],
    ['notes.txt', 'text/plain', '*/*', true],
    ['notes', '', '*/*', true],
    ['notes.txt', 'text/plain;charset=utf-8', 'text/plain', true],
  ])('%s (%s) against %s is %s', (name, type, accept, expected) => {
    expect(matchesAccept(file(name, type), accept)).toBe(expected)
  })
  it.each([undefined, '', ' , '])('accepts every file for %j', (accept) => {
    expect(matchesAccept(file('any.bin'), accept)).toBe(true)
  })
})
