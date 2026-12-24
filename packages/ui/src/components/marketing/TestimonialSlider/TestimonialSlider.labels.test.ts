import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import TestimonialSlider from './TestimonialSlider.vue'

const items = [{ quote: 'Sample quote', author: 'Sample name' }]
const make = (attrs = '', provider = '{}') =>
  mount(
    defineComponent({
      components: { ConfigProvider, TestimonialSlider },
      data: () => ({ items }),
      template: `<ConfigProvider :labels="${provider}"><TestimonialSlider :items="items" ${attrs} /></ConfigProvider>`,
    }),
  )
const read = (w: ReturnType<typeof make>) => ({
  root: w.find('[data-slot="testimonial-slider"]').attributes('aria-roledescription'),
  slide: w.find('[data-slot="testimonial-slider-slide"]').attributes('aria-roledescription'),
  track: w.find('[data-slot="testimonial-slider-track"]').attributes('aria-label'),
})

describe('TestimonialSlider translatable role names', () => {
  it('keeps the English defaults', () => {
    expect(read(make())).toEqual({ root: 'carousel', slide: 'slide', track: 'Slides' })
  })
  it('reads ConfigProvider keys', () => {
    const w = make('', `{ 'testimonialSlider.roleDescription': 'Karussell', 'testimonialSlider.slideRoleDescription': 'Folie', 'testimonialSlider.slides': 'Folien' }`)
    expect(read(w)).toEqual({ root: 'Karussell', slide: 'Folie', track: 'Folien' })
  })
  it('lets the labels and slidesLabel props win', () => {
    const w = make(`:labels="{ roleDescription: 'Carrousel', slideRoleDescription: 'Diapo' }" slides-label="Diapos"`)
    expect(read(w)).toEqual({ root: 'Carrousel', slide: 'Diapo', track: 'Diapos' })
  })
})
