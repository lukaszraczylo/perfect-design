import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export type ToastVariant = 'default' | 'success' | 'warning' | 'danger' | 'info'

export interface ToastInput {
  title: string
  description?: string
  variant?: ToastVariant
  /** Auto-dismiss delay in ms. 0 or Infinity = sticky. Default: `setDefaultDurations`, else 5000. */
  duration?: number
  /** Optional action button. */
  action?: { label: string; onClick: () => void }
  /** Dedupe key: pushing a toast with an existing key replaces it instead of stacking. */
  key?: string
}

/** Default auto-dismiss delays in ms: `all` for every toast, a variant name for that variant. 0 or Infinity = sticky. */
export type ToastDurations = Partial<Record<ToastVariant | 'all', number>>

export interface Toast extends Required<Pick<ToastInput, 'title' | 'variant' | 'duration'>> {
  id: string
  description?: string
  action?: ToastInput['action']
  key?: string
  /** Counts `update` calls, so a countdown bar can restart. */
  revision?: number
}

/** A toast described by its title, or by the full input. */
export type ToastContent = string | ToastInput

export interface ToastPromiseMessages<T> {
  loading: ToastContent
  success: ToastContent | ((value: T) => ToastContent)
  error: ToastContent | ((reason: unknown) => ToastContent)
}

export const DEFAULT_TOAST_DURATION = 5000
export const MAX_TOASTS = 5

let counter = 0

/** Global toast queue. Render once with `<Toaster />`; push from anywhere with `useToastStore().push(...)`. */
export const useToastStore = defineStore('pd-toasts', () => {
  const toasts = ref<Toast[]>([])
  const timers = new Map<string, { remaining: number; startedAt: number; handle?: ReturnType<typeof setTimeout> }>()
  const reasons = ref<string[]>([])
  /** True while any `pause` reason is held. */
  const paused = computed(() => reasons.value.length > 0)

  const durations = ref<ToastDurations>({})
  const defaultDuration = (variant: ToastVariant) => durations.value[variant] ?? durations.value.all ?? DEFAULT_TOAST_DURATION

  /** Set app-wide and per-variant defaults. Merged with earlier calls; `undefined` or an invalid value removes that entry. */
  function setDefaultDurations(next: ToastDurations) {
    const merged: ToastDurations = { ...durations.value, ...next }
    for (const [key, ms] of Object.entries(merged)) if (!(typeof ms === 'number' && ms >= 0)) delete merged[key as keyof ToastDurations]
    durations.value = merged
  }

  function clearTimer(id: string) {
    clearTimeout(timers.get(id)?.handle)
    timers.delete(id)
  }

  function run(id: string) {
    const t = timers.get(id)
    if (!t) return
    t.startedAt = Date.now()
    t.handle = setTimeout(() => dismiss(id), t.remaining)
  }

  function arm(id: string, duration: number) {
    clearTimer(id)
    if (!(duration > 0 && Number.isFinite(duration))) return
    timers.set(id, { remaining: duration, startedAt: 0 })
    if (!paused.value) run(id)
  }

  /** Freeze every countdown until `resume` is called with the same reason. */
  function pause(reason = 'manual') {
    if (reasons.value.includes(reason)) return
    const wasRunning = !paused.value
    reasons.value = [...reasons.value, reason]
    if (!wasRunning) return
    for (const t of timers.values()) {
      clearTimeout(t.handle)
      t.remaining = Math.max(0, t.remaining - (Date.now() - t.startedAt))
    }
  }

  /** Release one reason. When none is left, countdowns continue with at least `minRemaining` ms. */
  function resume(reason = 'manual', minRemaining = 0) {
    if (!reasons.value.includes(reason)) return
    reasons.value = reasons.value.filter((r) => r !== reason)
    if (paused.value) return
    for (const [id, t] of timers) {
      t.remaining = Math.max(t.remaining, minRemaining)
      run(id)
    }
  }

  /** Start the countdown of toasts that have none, such as those carried over from a server render. */
  function startTimers() {
    for (const t of toasts.value) if (!timers.has(t.id)) arm(t.id, t.duration)
  }

  function dismiss(id: string) {
    clearTimer(id)
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function clear() {
    for (const id of [...timers.keys()]) clearTimer(id)
    toasts.value = []
  }

  function requireTitle(value: string | undefined): string {
    const title = (value ?? '').trim()
    if (!title) throw new Error('Toast requires a non-empty title')
    return title
  }

  function push(input: ToastInput): string {
    const title = requireTitle(input.title)
    if (input.key) {
      const existing = toasts.value.find((t) => t.key === input.key)
      if (existing) dismiss(existing.id)
    }
    let id = `toast-${++counter}`
    // State carried over from a server render already holds ids from another module counter.
    while (toasts.value.some((t) => t.id === id)) id = `toast-${++counter}`
    const variant = input.variant ?? 'default'
    const duration = input.duration ?? defaultDuration(variant)
    const toast: Toast = { id, title, description: input.description, variant, duration, action: input.action, key: input.key }
    toasts.value = [...toasts.value, toast].slice(-MAX_TOASTS)
    // evicted toasts lose their timers
    for (const id of [...timers.keys()]) if (!toasts.value.some((t) => t.id === id)) clearTimer(id)
    arm(id, duration)
    return id
  }

  /** Change a toast in place and restart its countdown. Returns false when the toast is gone. */
  function update(id: string, patch: Partial<ToastInput>): boolean {
    const old = toasts.value.find((t) => t.id === id)
    if (!old) return false
    const next: Toast = {
      ...old,
      ...patch,
      id,
      title: patch.title === undefined ? old.title : requireTitle(patch.title),
      variant: patch.variant ?? old.variant,
      duration: patch.duration ?? old.duration,
      revision: (old.revision ?? 0) + 1,
    }
    if (next.key) {
      const other = toasts.value.find((t) => t.id !== id && t.key === next.key)
      if (other) dismiss(other.id)
    }
    toasts.value = toasts.value.map((t) => (t.id === id ? next : t))
    arm(id, next.duration)
    return true
  }

  const toInput = (content: ToastContent): ToastInput => (typeof content === 'string' ? { title: content } : content)

  /**
   * A sticky `loading` toast that becomes the `success` or `error` toast when the work settles. Returns the work's promise.
   * A loading toast that was dismissed is followed by a new one, so the outcome is still reported.
   */
  function promise<T>(work: PromiseLike<T> | (() => PromiseLike<T>), messages: ToastPromiseMessages<T>): Promise<T> {
    const id = push({ duration: 0, ...toInput(messages.loading) })
    const finish = (content: ToastContent, variant: ToastVariant) => {
      const input: ToastInput = { variant, duration: defaultDuration(variant), description: undefined, action: undefined, ...toInput(content) }
      if (!update(id, input)) push(input)
    }
    const result = new Promise<T>((resolve) => resolve(typeof work === 'function' ? work() : work))
    result.then(
      (value) => finish(typeof messages.success === 'function' ? messages.success(value) : messages.success, 'success'),
      (reason) => finish(typeof messages.error === 'function' ? messages.error(reason) : messages.error, 'danger'),
    )
    return result
  }

  const success = (title: string, description?: string) => push({ title, description, variant: 'success' })
  const error = (title: string, description?: string) => push({ title, description, variant: 'danger' })
  const warning = (title: string, description?: string) => push({ title, description, variant: 'warning' })
  const info = (title: string, description?: string) => push({ title, description, variant: 'info' })

  return { toasts, paused, push, update, promise, setDefaultDurations, pause, resume, startTimers, dismiss, clear, success, error, warning, info }
})
