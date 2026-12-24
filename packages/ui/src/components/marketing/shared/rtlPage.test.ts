import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, type Component } from 'vue'
import ActivityFeed from '../../data-display/ActivityFeed/ActivityFeed.vue'
import BoardColumn from '../../data-display/BoardColumn/BoardColumn.vue'
import Carousel from '../../data-display/Carousel/Carousel.vue'
import CarouselContent from '../../data-display/Carousel/CarouselContent.vue'
import CarouselItem from '../../data-display/Carousel/CarouselItem.vue'
import ChatThread from '../../data-display/ChatThread/ChatThread.vue'
import ConversationList from '../../data-display/ConversationList/ConversationList.vue'
import CtaBand from '../CtaBand/CtaBand.vue'
import Hero from '../Hero/Hero.vue'
import PricingCard from '../PricingCard/PricingCard.vue'
import PricingGrid from '../PricingGrid/PricingGrid.vue'
import PricingTable from '../PricingTable/PricingTable.vue'
import RateCard from '../RateCard/RateCard.vue'
import TestimonialSlider from '../TestimonialSlider/TestimonialSlider.vue'
import TieredPricing from '../TieredPricing/TieredPricing.vue'

beforeEach(() => {
  document.documentElement.dir = 'rtl'
})
afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

const plan = { name: 'Sample plan', price: 5, currency: 'EUR' }
const cases: [string, unknown, Record<string, unknown>][] = [
  ['ActivityFeed', ActivityFeed, { label: 'Sample', events: [{ id: 1, action: 'ran', time: '2026-03-04' }] }],
  ['BoardColumn', BoardColumn, { id: 'todo', title: 'To do' }],
  ['ChatThread', ChatThread, { label: 'Sample' }],
  ['ConversationList', ConversationList, { items: [{ id: 'a', title: 'Sample chat' }] }],
  ['CtaBand', CtaBand, { headline: 'Sample' }],
  ['Hero', Hero, { title: 'Sample' }],
  ['PricingCard', PricingCard, plan],
  ['PricingGrid', PricingGrid, { plans: [plan] }],
  ['PricingTable', PricingTable, { caption: 'Sample', plans: [plan] }],
  ['RateCard', RateCard, { caption: 'Sample', items: [{ name: 'Sample', unit: 'request', rate: 1 }] }],
  ['TestimonialSlider', TestimonialSlider, { items: [{ quote: 'Sample quote', author: 'Sample name' }] }],
  ['TieredPricing', TieredPricing, { caption: 'Sample', tiers: [{ upTo: null, rate: 1 }] }],
]

describe('right-to-left page', () => {
  it.each(cases)('%s does not force a left-to-right direction', (_name, component, props) => {
    const w = mount(component as Component, { props, attachTo: document.body })
    expect(document.body.querySelector('[dir="ltr"]')).toBeNull()
    w.unmount()
  })
  it('Carousel does not force a left-to-right direction', () => {
    mount({ render: () => h(Carousel, { label: 'Sample' }, () => h(CarouselContent, null, () => h(CarouselItem, null, () => 'One'))) }, { attachTo: document.body })
    expect(document.body.querySelector('[dir="ltr"]')).toBeNull()
  })
})
