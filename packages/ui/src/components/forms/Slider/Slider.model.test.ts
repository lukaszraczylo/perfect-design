import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { Slider } from '.'

describe('Slider model and labels', () => {
  it('returns to the model when a controlled parent rejects a change', async () => {
    const w = mount(Slider, { props: { modelValue: [10], ariaLabel: 'Volume' }, attachTo: document.body })
    await w.find('[data-slot=slider-thumb]').trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    await nextTick()
    expect(w.emitted('update:modelValue')).toEqual([[[11]]])
    expect(w.find('[data-slot=slider-thumb]').attributes('aria-valuenow')).toBe('10')
    w.unmount()
  })

  it('translates the thumb index name', () => {
    const w = mount({
      components: { ConfigProvider, Slider },
      template: `<ConfigProvider :labels="{ 'slider.thumb': '{label} {index} z {count}' }"><Slider :model-value="[1, 2]" aria-label="Cena" /></ConfigProvider>`,
    })
    expect(w.findAll('[data-slot=slider-thumb]').map((t) => t.attributes('aria-label'))).toEqual(['Cena 1 z 2', 'Cena 2 z 2'])
  })
})
