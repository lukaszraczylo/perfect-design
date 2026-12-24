import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { DEFAULT_TOAST_DURATION, MAX_TOASTS, useToastStore } from './toast'

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

describe('useToastStore', () => {
  it('pushes a toast with defaults and returns its id', () => {
    const s = useToastStore()
    const id = s.push({ title: 'Saved' })
    expect(s.toasts).toHaveLength(1)
    expect(s.toasts[0]).toMatchObject({ id, title: 'Saved', variant: 'default', duration: 5000 })
  })

  it('auto-dismisses after the duration', () => {
    const s = useToastStore()
    s.push({ title: 'x', duration: 1000 })
    vi.advanceTimersByTime(999)
    expect(s.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(s.toasts).toHaveLength(0)
  })

  it.each([0, Infinity])('duration %s is sticky', (duration) => {
    const s = useToastStore()
    s.push({ title: 'sticky', duration })
    vi.advanceTimersByTime(60_000)
    expect(s.toasts).toHaveLength(1)
  })

  it('dismiss removes one and cancels its timer; unknown id is a no-op', () => {
    const s = useToastStore()
    const a = s.push({ title: 'a' })
    s.push({ title: 'b' })
    s.dismiss(a)
    s.dismiss('nope')
    expect(s.toasts.map((t) => t.title)).toEqual(['b'])
  })

  it('rejects empty / whitespace titles (bad input)', () => {
    const s = useToastStore()
    expect(() => s.push({ title: '' })).toThrow()
    expect(() => s.push({ title: '   ' })).toThrow()
    expect(s.toasts).toHaveLength(0)
  })

  it('caps the queue at MAX_TOASTS, dropping the oldest', () => {
    const s = useToastStore()
    for (let i = 0; i < MAX_TOASTS + 2; i++) s.push({ title: `t${i}` })
    expect(s.toasts).toHaveLength(MAX_TOASTS)
    expect(s.toasts[0].title).toBe('t2')
  })

  it('dedupes by key', () => {
    const s = useToastStore()
    s.push({ title: 'one', key: 'k' })
    s.push({ title: 'two', key: 'k' })
    expect(s.toasts.map((t) => t.title)).toEqual(['two'])
  })

  it('helpers set variants', () => {
    const s = useToastStore()
    s.success('a')
    s.error('b', 'desc')
    s.warning('c')
    s.info('d')
    expect(s.toasts.map((t) => t.variant)).toEqual(['success', 'danger', 'warning', 'info'])
    expect(s.toasts[1].description).toBe('desc')
  })

  it('clear removes everything and stops timers', () => {
    const s = useToastStore()
    s.push({ title: 'a' })
    s.push({ title: 'b' })
    s.clear()
    expect(s.toasts).toHaveLength(0)
    vi.advanceTimersByTime(10_000)
    expect(s.toasts).toHaveLength(0)
  })
})

describe('pause and resume', () => {
  it('freezes the remaining time and continues it', () => {
    const s = useToastStore()
    s.push({ title: 'a', duration: 5000 })
    vi.advanceTimersByTime(2000)
    s.pause()
    expect(s.paused).toBe(true)
    vi.advanceTimersByTime(60_000)
    expect(s.toasts).toHaveLength(1)
    s.resume()
    expect(s.paused).toBe(false)
    vi.advanceTimersByTime(2999)
    expect(s.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(s.toasts).toHaveLength(0)
  })

  it('stays paused until every reason is released, and applies the minimum remaining time', () => {
    const s = useToastStore()
    s.push({ title: 'a', duration: 100 })
    s.pause('hover')
    s.pause('focus')
    s.resume('hover', 1000)
    vi.advanceTimersByTime(5000)
    expect(s.toasts).toHaveLength(1)
    s.resume('focus', 1000)
    vi.advanceTimersByTime(999)
    expect(s.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(s.toasts).toHaveLength(0)
  })

  it('a toast pushed while paused waits; sticky toasts stay; resume without pause changes nothing', () => {
    const s = useToastStore()
    s.resume('nope', 9000)
    s.pause()
    s.push({ title: 'a', duration: 100 })
    s.push({ title: 'sticky', duration: 0 })
    vi.advanceTimersByTime(500)
    expect(s.toasts).toHaveLength(2)
    s.resume()
    vi.advanceTimersByTime(100)
    expect(s.toasts.map((t) => t.title)).toEqual(['sticky'])
  })
})

describe('update', () => {
  it('patches in place, keeps the id and restarts the timer', () => {
    const s = useToastStore()
    const id = s.push({ title: 'Saving', description: 'x', duration: 0 })
    expect(s.update(id, { title: 'Saved', description: undefined, variant: 'success', duration: 1000 })).toBe(true)
    expect(s.toasts).toHaveLength(1)
    expect(s.toasts[0]).toMatchObject({ id, title: 'Saved', variant: 'success', duration: 1000 })
    expect(s.toasts[0].description).toBeUndefined()
    vi.advanceTimersByTime(1000)
    expect(s.toasts).toHaveLength(0)
  })

  it('unknown id returns false; a blank title throws and changes nothing', () => {
    const s = useToastStore()
    const id = s.push({ title: 'a' })
    expect(s.update('nope', { title: 'b' })).toBe(false)
    expect(() => s.update(id, { title: '  ' })).toThrow(/non-empty title/)
    expect(s.toasts[0].title).toBe('a')
  })

  it('taking the key of another toast replaces that toast', () => {
    const s = useToastStore()
    s.push({ title: 'old', key: 'k' })
    const id = s.push({ title: 'new' })
    s.update(id, { key: 'k' })
    expect(s.toasts.map((t) => t.title)).toEqual(['new'])
  })
})

describe('promise', () => {
  it('shows loading, then success from the resolved value, under one id', async () => {
    const s = useToastStore()
    let resolve!: (v: number) => void
    const task = new Promise<number>((r) => (resolve = r))
    const result = s.promise(task, { loading: 'Saving', success: (n) => `Saved ${n} rows`, error: 'Not saved' })
    const id = s.toasts[0].id
    vi.advanceTimersByTime(60_000)
    expect(s.toasts[0]).toMatchObject({ title: 'Saving', duration: 0 })
    resolve(3)
    await expect(result).resolves.toBe(3)
    expect(s.toasts[0]).toMatchObject({ id, title: 'Saved 3 rows', variant: 'success', duration: 5000 })
    vi.advanceTimersByTime(5000)
    expect(s.toasts).toHaveLength(0)
  })

  it('shows the error toast and keeps the rejection for the caller', async () => {
    const s = useToastStore()
    const result = s.promise(() => Promise.reject(new Error('disk full')), {
      loading: 'Saving',
      success: 'Saved',
      error: (e) => ({ title: 'Not saved', description: (e as Error).message }),
    })
    await expect(result).rejects.toThrow('disk full')
    expect(s.toasts[0]).toMatchObject({ title: 'Not saved', description: 'disk full', variant: 'danger' })
  })

  it('a dismissed loading toast still reports the outcome', async () => {
    const s = useToastStore()
    const result = s.promise(Promise.resolve(1), { loading: 'Saving', success: 'Saved', error: 'Not saved' })
    s.clear()
    await result
    expect(s.toasts.map((t) => t.title)).toEqual(['Saved'])
  })
})

describe('default durations', () => {
  const last = () => useToastStore().toasts.at(-1)!.duration

  it('stay at 5000 ms until set', () => {
    useToastStore().push({ title: 'a' })
    expect(last()).toBe(DEFAULT_TOAST_DURATION)
  })
  it('take the variant over the app-wide value, and the toast over both', () => {
    const s = useToastStore()
    s.setDefaultDurations({ all: 8000, danger: 0 })
    s.success('a')
    expect(last()).toBe(8000)
    s.error('b')
    expect(last()).toBe(0)
    s.push({ title: 'c', variant: 'danger', duration: 100 })
    expect(last()).toBe(100)
  })
  it('merges later calls and drops a value set to undefined', () => {
    const s = useToastStore()
    s.setDefaultDurations({ all: 8000, info: 1000 })
    s.setDefaultDurations({ info: undefined })
    s.info('a')
    expect(last()).toBe(8000)
  })
  it('ignores negative and non-numeric values', () => {
    const s = useToastStore()
    s.setDefaultDurations({ all: -1, warning: Number.NaN, info: 'long' as never })
    s.warning('a')
    s.info('b')
    expect(s.toasts.map((t) => t.duration)).toEqual([DEFAULT_TOAST_DURATION, DEFAULT_TOAST_DURATION])
  })
  it('dismisses after the configured time', () => {
    const s = useToastStore()
    s.setDefaultDurations({ all: 200 })
    s.push({ title: 'a' })
    vi.advanceTimersByTime(200)
    expect(s.toasts).toHaveLength(0)
  })
  it('applies to the outcome of a promise toast', async () => {
    const s = useToastStore()
    s.setDefaultDurations({ success: 900 })
    await s.promise(Promise.resolve(1), { loading: 'l', success: 'done', error: 'no' })
    await Promise.resolve()
    expect(last()).toBe(900)
  })
})
