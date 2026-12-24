import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { useForm, type UseFormOptions } from './useForm'

const make = <T extends object>(options: UseFormOptions<T>) => {
  let form!: ReturnType<typeof useForm<T>>
  const wrapper = mount(defineComponent({ setup: () => ((form = useForm(options)), () => h('div')) }))
  return { form, wrapper }
}
const deferred = <T = void>() => {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)))
  return { promise, resolve, reject }
}
const required = (v: { email: string }) => (v.email ? {} : { email: 'Enter an email' })

afterEach(() => vi.restoreAllMocks())

describe('useForm', () => {
  it('never changes initialValues, deeply or through reactivity', () => {
    const source = reactive({ name: 'a', address: { city: 'b' }, tags: ['x'], when: new Date(0) })
    const { form } = make({ initialValues: source })
    form.values.address.city = 'z'
    form.values.tags.push('y')
    form.values.when.setTime(5)
    expect(source.address.city).toBe('b')
    expect(source.tags).toEqual(['x'])
    expect(source.when.getTime()).toBe(0)
    expect(form.dirty).toBe(true)
  })

  it('validates on submit, then on every change', async () => {
    const validate = vi.fn(required)
    const onSubmit = vi.fn()
    const { form } = make({ initialValues: { email: '' }, validate, onSubmit })
    form.values.email = 'a'
    form.values.email = ''
    await flushPromises()
    expect(validate).not.toHaveBeenCalled()
    expect(await form.submit()).toBe(false)
    expect(form.errors).toEqual({ email: 'Enter an email' })
    expect(form.touched.email).toBe(true)
    expect(form.submitCount).toBe(1)
    form.control('email')['onUpdate:modelValue']('a@b.test')
    await flushPromises()
    expect(form.errors).toEqual({})
    expect(await form.submit()).toBe(true)
    expect(onSubmit).toHaveBeenCalledWith({ email: 'a@b.test' })
  })

  it('drops empty messages and accepts a validate that returns nothing', async () => {
    const { form } = make({ initialValues: { a: 1 }, validate: () => ({ a: '', b: undefined }) })
    expect(await form.submit()).toBe(true)
    const bare = make({ initialValues: { a: 1 }, validate: () => {} })
    expect(await bare.form.submit()).toBe(true)
  })

  it('handles nested and array paths, and ignores prototype paths', () => {
    const { form } = make({ initialValues: { items: [{ name: '' }] } as { items: { name: string }[]; extra?: any } })
    form.control('items.0.name')['onUpdate:modelValue']('Sample item')
    form.control('extra.list.0')['onUpdate:modelValue']('x')
    form.control('__proto__.polluted')['onUpdate:modelValue']('x')
    expect(form.values.items[0]!.name).toBe('Sample item')
    expect(form.values.extra).toEqual({ list: ['x'] })
    expect(({} as any).polluted).toBeUndefined()
    expect(form.control('items.0.name').name).toBe('items.0.name')
    expect(form.field('items.0.name').id).toBe(form.fieldId('items.0.name'))
    expect(form.control('missing.path').modelValue).toBeUndefined()
  })

  it('never lets an older async result overwrite a newer one', async () => {
    const runs: ReturnType<typeof deferred<Record<string, string>>>[] = []
    const { form } = make({ initialValues: { q: '' }, validate: () => (runs.push(deferred()), runs.at(-1)!.promise) })
    void form.submit()
    await flushPromises()
    runs[0]!.resolve({ q: 'first' })
    await flushPromises()
    form.values.q = 'a'
    await flushPromises()
    form.values.q = 'ab'
    await flushPromises()
    runs[2]!.resolve({ q: 'newest' })
    runs[1]!.resolve({ q: 'stale' })
    await flushPromises()
    expect(form.errors.q).toBe('newest')
  })

  it('submits the values that were validated when they change during an async validation', async () => {
    const runs: ReturnType<typeof deferred<Record<string, string>>>[] = []
    const onSubmit = vi.fn()
    const { form } = make({ initialValues: { q: 'a' }, validate: () => (runs.push(deferred()), runs.at(-1)!.promise), onSubmit })
    const done = form.submit()
    form.values.q = 'b'
    await flushPromises()
    runs[0]!.resolve({})
    await flushPromises()
    expect(onSubmit).not.toHaveBeenCalled()
    runs[1]!.resolve({})
    expect(await done).toBe(true)
    expect(onSubmit).toHaveBeenCalledWith({ q: 'b' })
  })

  it('ignores a second submit while one runs', async () => {
    const run = deferred()
    const onSubmit = vi.fn(() => run.promise)
    const { form } = make({ initialValues: {}, onSubmit })
    const first = form.submit()
    expect(form.submitting).toBe(true)
    expect(await form.submit()).toBe(false)
    run.resolve()
    expect(await first).toBe(true)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(form.submitting).toBe(false)
  })

  it('clears submitting and rejects when onSubmit or validate rejects', async () => {
    const { form } = make({ initialValues: {}, onSubmit: () => Promise.reject(new Error('offline')) })
    await expect(form.submit()).rejects.toThrow('offline')
    expect(form.submitting).toBe(false)
    const other = make({ initialValues: {}, validate: () => Promise.reject(new Error('schema')) })
    await expect(other.form.submit()).rejects.toThrow('schema')
    expect(other.form.submitting).toBe(false)
  })

  it('logs a validate failure during revalidation', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    let fail = false
    const { form } = make({ initialValues: { a: '' }, validate: () => (fail ? Promise.reject(new Error('x')) : {}) })
    await form.submit()
    fail = true
    form.values.a = 'b'
    await flushPromises()
    expect(log).toHaveBeenCalled()
  })

  it('keeps a server error until its value changes or the next submit', async () => {
    let taken = true
    const { form } = make({
      initialValues: { email: 'a@b.test', name: 'n' },
      validate: () => ({}),
      onSubmit: (): void => {
        if (taken) form.setErrors({ email: 'Already in use', name: 'Too short' })
      },
    })
    expect(await form.submit()).toBe(false)
    form.values.name = 'longer'
    await flushPromises()
    expect(form.errors).toEqual({ email: 'Already in use' })
    taken = false
    expect(await form.submit()).toBe(true)
    expect(form.errors).toEqual({})
  })

  it('reset restores, takes a new baseline and discards a pending submit', async () => {
    const run = deferred<Record<string, string>>()
    const onSubmit = vi.fn()
    const { form } = make({ initialValues: { a: '1' } as { a: string; b?: string }, validate: () => run.promise, onSubmit })
    form.values.b = 'extra'
    const pending = form.submit()
    form.reset()
    run.resolve({ a: 'late' })
    expect(await pending).toBe(false)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(form.values).toEqual({ a: '1' })
    expect(form.errors).toEqual({})
    expect(form.submitCount).toBe(0)
    form.reset({ a: '2' })
    expect(form.values.a).toBe('2')
    expect(form.dirty).toBe(false)
  })

  it('takes an event argument as no handler and works outside a component', async () => {
    const onSubmit = vi.fn()
    const form = useForm({ initialValues: { a: 1 }, onSubmit })
    await form.submit(new MouseEvent('click') as never)
    expect(onSubmit).toHaveBeenCalledWith({ a: 1 })
    expect(form.fieldId('a')).toMatch(/-a$/)
    expect(form.fieldId('a')).not.toBe(useForm({ initialValues: {} }).fieldId('a'))
  })

  it('compares nested values for dirty', () => {
    const { form } = make({ initialValues: { list: [{ d: new Date(0), n: null }] } })
    expect(form.dirty).toBe(false)
    form.values.list[0]!.d = new Date(0)
    expect(form.dirty).toBe(false)
    form.values.list.push({ d: new Date(0), n: null })
    expect(form.dirty).toBe(true)
  })
})

describe('useForm values that are not plain data', () => {
  class Money {
    #cents = 5
    get cents() {
      return this.#cents
    }
  }
  it('hands class instances over unwrapped and starts clean', async () => {
    let got = 0
    const { form } = make({ initialValues: { price: new Money() }, onSubmit: (v) => void (got = v.price.cents) })
    expect(form.dirty).toBe(false)
    expect(await form.submit()).toBe(true)
    expect(got).toBe(5)
  })
  it('copies Set and Map: the source stays, dirty follows and reset restores', () => {
    const source = { tags: new Set(['x']), limits: new Map([['a', { max: 1 }]]) }
    const { form } = make({ initialValues: source })
    expect(form.dirty).toBe(false)
    form.values.tags.add('y')
    expect(form.dirty).toBe(true)
    form.values.tags.delete('y')
    expect(form.dirty).toBe(false)
    form.values.limits.get('a')!.max = 9
    expect(form.dirty).toBe(true)
    expect(source.limits.get('a')!.max).toBe(1)
    form.reset()
    expect(form.values.limits.get('a')!.max).toBe(1)
    expect(form.dirty).toBe(false)
  })
  it('a submit touches array and object fields as well as their parts', async () => {
    const { form } = make({ initialValues: { tags: ['a'], range: { from: 1, to: 2 }, none: [] }, onSubmit: () => {} })
    await form.submit()
    expect(Object.keys(form.touched).sort()).toEqual(['none', 'range', 'range.from', 'range.to', 'tags', 'tags.0'])
  })
})
