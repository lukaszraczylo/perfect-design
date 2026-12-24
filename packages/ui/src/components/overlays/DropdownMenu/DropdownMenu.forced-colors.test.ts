import { describe, expect, it } from 'vitest'
import { menuIndicatorItemClass, menuItem, menuItemClass } from '../menuStyles'

describe('highlighted menu row in forced colours', () => {
  it.each([
    ['base row', menuItem],
    ['destructive row', menuItemClass({ density: 'default', size: 'md' }, { destructive: true })],
    ['indicator row', menuIndicatorItemClass({ density: 'compact', size: 'lg' })],
  ])('%s opts out of the backplate and colours its whole content', (_name, classes) => {
    const list = classes.split(' ')
    expect(list).toContain('forced-colors:data-[highlighted]:forced-color-adjust-none')
    expect(list).toContain('forced-colors:data-[highlighted]:[&_*]:text-[HighlightText]')
  })
})
