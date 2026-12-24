import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

/**
 * A polite status region placed after `anchor`, outside it: a `tree` may only own tree items, so the region cannot be a
 * child, and a second root element would move `class` and attributes off the tree.
 */
export function useStatusRegion(anchor: Readonly<Ref<HTMLElement | null>>, slot: string, message: Ref<string>): void {
  let region: HTMLElement | undefined
  onMounted(() => {
    region = document.createElement('span')
    region.setAttribute('role', 'status')
    region.className = 'sr-only'
    region.dataset.slot = slot
    anchor.value?.after(region)
  })
  watch(message, (text) => {
    if (region) region.textContent = text
  })
  onBeforeUnmount(() => region?.remove())
}
