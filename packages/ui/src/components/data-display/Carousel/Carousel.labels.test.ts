import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { Carousel, CarouselContent, CarouselItem } from './index'

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

const make = async (attrs: string, provider = '{}') => {
  const w = mount(
    defineComponent({
      components: { ConfigProvider, Carousel, CarouselContent, CarouselItem },
      template: `<ConfigProvider :labels="${provider}"><Carousel label="Sample slides" ${attrs}><CarouselContent><CarouselItem>One</CarouselItem><CarouselItem>Two</CarouselItem></CarouselContent></Carousel></ConfigProvider>`,
    }),
    { attachTo: document.body },
  )
  await nextTick()
  return w
}
const roles = (w: Awaited<ReturnType<typeof make>>) => ({
  root: w.find('[data-slot="carousel"]').attributes('aria-roledescription'),
  slide: w.find('[data-slot="carousel-item"]').attributes('aria-roledescription'),
  track: w.find('[data-slot="carousel-content"]').attributes('aria-label'),
})

describe('Carousel translatable role names', () => {
  it('keeps the English defaults', async () => {
    expect(roles(await make(''))).toEqual({ root: 'carousel', slide: 'slide', track: 'Slides' })
  })
  it('reads ConfigProvider keys', async () => {
    const w = await make('', `{ 'carousel.roleDescription': 'Karussell', 'carousel.slideRoleDescription': 'Folie', 'carousel.track': 'Folien' }`)
    expect(roles(w)).toEqual({ root: 'Karussell', slide: 'Folie', track: 'Folien' })
  })
  it('lets the labels prop win', async () => {
    const w = await make(`:labels="{ roleDescription: 'Carrousel', slideRoleDescription: 'Diapo', track: 'Diapos' }"`)
    expect(roles(w)).toEqual({ root: 'Carrousel', slide: 'Diapo', track: 'Diapos' })
  })
})
