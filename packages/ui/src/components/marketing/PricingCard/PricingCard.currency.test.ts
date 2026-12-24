import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import PricingGrid from '../PricingGrid/PricingGrid.vue'
import PricingTable from '../PricingTable/PricingTable.vue'
import PricingCard from './PricingCard.vue'

const amount = (props: Record<string, unknown>) => mount(PricingCard, { props: { name: 'Sample plan', ...props } }).find('[data-slot="pricing-card-amount"]').text()

describe('pricing currency and locale', () => {
  it('prints a numeric price as it is by default, also under a ConfigProvider locale', () => {
    expect(amount({ price: 1234.5 })).toBe('1234.5')
    const w = mount(defineComponent({ components: { ConfigProvider, PricingCard }, template: `<ConfigProvider locale="de-DE"><PricingCard name="Sample plan" :price="1234.5" /></ConfigProvider>` }))
    expect(w.find('[data-slot="pricing-card-amount"]').text()).toBe('1234.5')
  })
  it('formats a number with currency and locale, and leaves text alone', () => {
    expect(amount({ price: 1234.5, currency: 'EUR', locale: 'de-DE' })).toBe('1.234,50\u00a0€')
    expect(amount({ price: 29, currency: 'USD' })).toBe('$29')
    expect(amount({ price: 1234.5, locale: 'de-DE' })).toBe('1.234,5')
    expect(amount({ price: 'Custom', currency: 'EUR' })).toBe('Custom')
  })
  it('takes the ConfigProvider locale once a currency is set', () => {
    const w = mount(defineComponent({ components: { ConfigProvider, PricingCard }, template: `<ConfigProvider locale="de-DE"><PricingCard name="Sample plan" :price="5" currency="EUR" /></ConfigProvider>` }))
    expect(w.find('[data-slot="pricing-card-amount"]').text()).toBe('5\u00a0€')
  })
  it('PricingGrid passes currency and locale to its cards, and a plan can override them', () => {
    const w = mount(PricingGrid, { props: { currency: 'EUR', locale: 'de-DE', plans: [{ name: 'Sample A', price: 5 }, { name: 'Sample B', price: 5, currency: 'USD', locale: 'en-US' }] } })
    expect(w.findAll('[data-slot="pricing-card-amount"]').map((e) => e.text())).toEqual(['5\u00a0€', '$5'])
  })
  it('PricingTable formats plan prices', () => {
    const w = mount(PricingTable, { props: { caption: 'Sample plans', currency: 'EUR', locale: 'de-DE', plans: [{ name: 'Sample A', price: 1500 }, { name: 'Sample B', price: 'Custom' }] } })
    expect(w.findAll('[data-slot="pricing-table-amount"]').map((e) => e.text())).toEqual(['1.500\u00a0€', 'Custom'])
  })
})
