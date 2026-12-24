import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import RateCard from '../RateCard/RateCard.vue'
import TieredPricing from './TieredPricing.vue'

const tiers = [{ upTo: 100, rate: 0.5 }, { upTo: null, rate: 0.0004 }]
const items = [{ name: 'Sample request', unit: 'request', rate: 0.0004 }, { name: 'Sample seat', unit: 'seat', rate: 5 }]
const tierRates = (props: Record<string, unknown> = {}) => mount(TieredPricing, { props: { caption: 'Sample pricing', tiers, ...props } }).findAll('[data-slot="tiered-pricing-rate"]').map((e) => e.text())
const cardRates = (props: Record<string, unknown> = {}) => mount(RateCard, { props: { caption: 'Sample rates', items, ...props } }).findAll('[data-slot="rate-card-rate"]').map((e) => e.text())

describe('rate fraction digits', () => {
  it('stays automatic by default', () => {
    expect(tierRates()).toEqual(['$0.50', '$0.0004'])
    expect(cardRates()).toEqual(['$0.0004', '$5.00'])
  })
  it('honours a minimum and a maximum', () => {
    expect(tierRates({ minimumFractionDigits: 4 })).toEqual(['$0.5000', '$0.0004'])
    expect(tierRates({ maximumFractionDigits: 2 })).toEqual(['$0.50', '$0.00'])
    expect(cardRates({ minimumFractionDigits: 0, maximumFractionDigits: 4 })).toEqual(['$0.0004', '$5'])
  })
  it('ignores invalid values and lets the maximum win over a larger minimum', () => {
    expect(tierRates({ minimumFractionDigits: -1, maximumFractionDigits: Number.NaN })).toEqual(['$0.50', '$0.0004'])
    expect(tierRates({ minimumFractionDigits: 6, maximumFractionDigits: 4 })).toEqual(['$0.5000', '$0.0004'])
  })
})

describe('camelCase label prefixes', () => {
  const under = (template: string, labels: Record<string, string>) =>
    mount(defineComponent({ components: { ConfigProvider, TieredPricing, RateCard }, data: () => ({ labels, tiers, items }), template: `<ConfigProvider :labels="labels">${template}</ConfigProvider>` })).text()
  it('reads tieredPricing.* and rateCard.*, and they win over the old keys', () => {
    expect(under('<TieredPricing caption="Sample" :tiers="tiers" />', { 'tieredPricing.rate': 'Preis', 'TieredPricing.rate': 'Old', 'TieredPricing.usage': 'Menge' })).toMatch(/Menge.*Preis/s)
    expect(under('<RateCard caption="Sample" :items="items" />', { 'rateCard.rate': 'Preis', 'RateCard.rate': 'Old', 'RateCard.item': 'Posten' })).toMatch(/Posten.*Preis/s)
  })
})
