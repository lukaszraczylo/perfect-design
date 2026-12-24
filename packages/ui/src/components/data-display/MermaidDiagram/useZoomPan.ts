import { computed, nextTick, ref } from 'vue'

export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 4
export const ZOOM_STEP = 1.25

/**
 * Zoom and pan of a scrolling box: zoom sets the drawing scale, panning is the box's own scrolling (touch and arrow
 * keys work natively), a mouse drags, two fingers pinch and Ctrl or Command plus the wheel zooms around the pointer.
 */
export function useZoomPan(fitted: () => number) {
  const box = ref<HTMLElement | null>(null)
  const zoom = ref<number | null>(null)
  const scale = computed(() => zoom.value ?? fitted())

  /** Zoom by `factor` and keep the point at `x`, `y` (box coordinates, default the middle) where it is. */
  async function zoomBy(factor: number, x?: number, y?: number) {
    const el = box.value
    const before = scale.value
    const next = Math.min(ZOOM_MAX, Math.max(Math.min(ZOOM_MIN, fitted()), before * factor))
    if (next === before) return
    const ax = x ?? (el?.clientWidth ?? 0) / 2
    const ay = y ?? (el?.clientHeight ?? 0) / 2
    const left = el?.scrollLeft ?? 0
    const top = el?.scrollTop ?? 0
    zoom.value = next
    await nextTick()
    if (!el) return
    el.scrollLeft = (left + ax) * (next / before) - ax
    el.scrollTop = (top + ay) * (next / before) - ay
  }
  const reset = () => {
    zoom.value = null
  }

  const pointers = new Map<number, { x: number; y: number }>()
  const spread = () => {
    const [a, b] = [...pointers.values()]
    const r = box.value!.getBoundingClientRect()
    return { distance: Math.hypot(b!.x - a!.x, b!.y - a!.y), x: (a!.x + b!.x) / 2 - r.left, y: (a!.y + b!.y) / 2 - r.top }
  }
  function pointerdown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (e.pointerType !== 'mouse') return
    e.preventDefault()
    box.value?.setPointerCapture?.(e.pointerId)
    box.value?.focus({ preventScroll: true })
  }
  function pointermove(e: PointerEvent) {
    const last = pointers.get(e.pointerId)
    if (!last || !box.value) return
    const before = pointers.size === 2 ? spread().distance : 0
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (before > 0) {
      const now = spread()
      void zoomBy(now.distance / before, now.x, now.y)
    } else if (e.pointerType === 'mouse') {
      box.value.scrollLeft -= e.clientX - last.x
      box.value.scrollTop -= e.clientY - last.y
    }
  }
  const pointerup = (e: PointerEvent) => void pointers.delete(e.pointerId)

  function wheel(e: WheelEvent) {
    if (!(e.ctrlKey || e.metaKey) || !box.value) return
    e.preventDefault()
    const r = box.value.getBoundingClientRect()
    void zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025)), e.clientX - r.left, e.clientY - r.top)
  }
  function keydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === '+' || e.key === '=') void zoomBy(ZOOM_STEP)
    else if (e.key === '-' || e.key === '_') void zoomBy(1 / ZOOM_STEP)
    else if (e.key === '0') reset()
    else return
    e.preventDefault()
  }

  return { box, scale, zoom, zoomBy, reset, pointerdown, pointermove, pointerup, wheel, keydown }
}
