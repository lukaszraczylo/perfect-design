import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import TagsInput from './TagsInput.vue'

let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

const make = (props: Record<string, unknown> = {}) => {
  wrapper = mount(TagsInput, { props: { ariaLabel: 'Tags', ...props }, attachTo: document.body })
  return wrapper.find<HTMLInputElement>('[data-slot=tags-input-input]')
}
const options = () => wrapper!.findAll('datalist option').map((o) => o.attributes('value'))

async function choose(input: ReturnType<typeof make>, value: string) {
  input.element.value = value
  input.element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }))
  await flushPromises()
}

describe('TagsInput suggestions', () => {
  it('renders no list without suggestions', () => {
    const input = make()
    expect(wrapper!.find('datalist').exists()).toBe(false)
    expect(input.attributes('list')).toBeUndefined()
  })

  it('offers the suggestions that are not tags yet', () => {
    const input = make({ suggestions: ['alpha', 'beta'], defaultValue: ['alpha'] })
    expect(input.attributes('list')).toBe(wrapper!.find('datalist').attributes('id'))
    expect(options()).toEqual(['beta'])
  })

  it('adds a chosen suggestion and empties the input', async () => {
    const input = make({ suggestions: ['alpha', 'beta'] })
    await choose(input, 'beta')
    expect(wrapper!.emitted('update:modelValue')).toEqual([[['beta']]])
    expect(wrapper!.emitted('add')).toEqual([['beta']])
    expect(input.element.value).toBe('')
    expect(options()).toEqual(['alpha'])
  })

  it('keeps validate and max in force', async () => {
    const input = make({ suggestions: ['alpha'], validate: () => 'No' })
    await choose(input, 'alpha')
    expect(wrapper!.emitted('update:modelValue')).toBeUndefined()
    wrapper!.unmount()
    const full = make({ suggestions: ['alpha'], max: 1, defaultValue: ['x'] })
    await choose(full, 'alpha')
    expect(wrapper!.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper!.emitted('reject')).toEqual([[{ value: 'alpha', reason: 'max' }]])
  })
})
