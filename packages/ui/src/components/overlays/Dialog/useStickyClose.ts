import { computed, ref } from 'vue'

/** Keeps the corner close button in view while its panel scrolls. At the top the button keeps its plain classes and style. */
export function useStickyClose() {
  const offset = ref(0)
  return {
    onScroll(e: Event) {
      if (e.target === e.currentTarget) offset.value = (e.currentTarget as HTMLElement).scrollTop
    },
    style: computed(() => (offset.value > 0 ? { transform: `translateY(${offset.value}px)` } : undefined)),
    // Opaque, so the text that scrolls under it does not show through.
    class: computed(() => (offset.value > 0 ? 'bg-popover opacity-100' : undefined)),
  }
}
