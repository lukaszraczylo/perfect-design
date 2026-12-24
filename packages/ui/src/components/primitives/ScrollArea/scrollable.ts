import { onBeforeUnmount, onMounted, onUpdated, ref, type Ref } from 'vue'

/** Accepts a DOM element or a component instance (template ref on a component, e.g. a reka-ui part that exposes `viewportElement`) and returns its element. */
export function toElement(value: unknown): HTMLElement | null {
  const exposed = value && typeof value === 'object' && 'viewportElement' in value ? (value as { viewportElement: unknown }).viewportElement : undefined
  const el = exposed ?? (value && typeof value === 'object' && '$el' in value ? (value as { $el: unknown }).$el : value)
  return el instanceof HTMLElement ? el : null
}

/** True when the element's content is larger than its box on either axis (1px tolerance for sub-pixel rounding). */
export function isScrollable(el: Element): boolean {
  return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
}

/**
 * Observes `targets()` and calls `onChange` after mount, after every update and whenever one of them (or its
 * first child) resizes. With `root`, elements added or removed under it later are picked up too. Cleans up on unmount. ResizeObserver is optional (older test DOMs).
 */
function observeTargets(targets: () => Element[], onChange: () => void, root?: () => Element | null) {
  let observer: ResizeObserver | undefined
  const attach = () => {
    observer?.disconnect()
    if (typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(onChange)
    for (const el of targets()) {
      observer.observe(el)
      if (el.firstElementChild) observer.observe(el.firstElementChild)
    }
  }
  let mutations: MutationObserver | undefined
  onMounted(() => {
    attach()
    onChange()
    const node = root?.()
    if (node && typeof MutationObserver !== 'undefined') {
      mutations = new MutationObserver(() => {
        attach()
        onChange()
      })
      mutations.observe(node, { childList: true, subtree: true })
    }
  })
  onUpdated(onChange)
  onBeforeUnmount(() => {
    observer?.disconnect()
    mutations?.disconnect()
  })
}

/**
 * Reactive "is this element scrolling" flag. A scrollable region must be reachable by keyboard
 * (WCAG 2.1.1, axe `scrollable-region-focusable`), so callers add `tabindex="0"` while it is true.
 */
export function useScrollable(el: Ref<unknown>): Ref<boolean> {
  const scrollable = ref(false)
  observeTargets(
    () => [toElement(el.value)].filter((e): e is HTMLElement => !!e),
    () => {
      const node = toElement(el.value)
      scrollable.value = !!node && isScrollable(node)
    },
  )
  return scrollable
}

const AUTO = 'data-auto-tabindex'
const AUTO_ROLE = 'data-auto-role'
const AUTO_LABEL = 'data-auto-label'

/** A keyboard stop needs a role and a name. A table keeps its own role, and names the author wrote stay. */
function nameRegion(node: HTMLElement, name: string | undefined) {
  if (name === undefined) return
  const named = node.hasAttribute('aria-labelledby') || !!node.querySelector(':scope > caption')
  if (named || (node.hasAttribute('aria-label') && !node.hasAttribute(AUTO_LABEL))) name = node.getAttribute('aria-label') ?? undefined
  else {
    node.setAttribute('aria-label', name)
    node.setAttribute(AUTO_LABEL, '')
  }
  if (node.tagName !== 'TABLE' && !node.hasAttribute('role')) {
    node.setAttribute('role', 'region')
    node.setAttribute(AUTO_ROLE, '')
  }
}

function unnameRegion(node: HTMLElement) {
  if (node.hasAttribute(AUTO_ROLE)) node.removeAttribute('role')
  if (node.hasAttribute(AUTO_LABEL)) node.removeAttribute('aria-label')
  node.removeAttribute(AUTO_ROLE)
  node.removeAttribute(AUTO_LABEL)
}

/**
 * Gives every matching scrolling descendant (default `pre`) `tabindex="0"` while it overflows, for content
 * the library does not render itself (Markdown, CMS HTML). Elements that already carry a `tabindex` are left alone.
 * With `name`, each of those also gets an accessible name (and `role="region"` unless it is a table).
 */
export function useFocusableScrollers(root: Ref<unknown>, selector = 'pre', name?: (node: HTMLElement) => string) {
  const nodes = () => Array.from(toElement(root.value)?.querySelectorAll<HTMLElement>(selector) ?? [])
  observeTargets(
    nodes,
    () => {
      for (const node of nodes()) {
        const auto = node.hasAttribute(AUTO)
        if (isScrollable(node)) {
          if (!node.hasAttribute('tabindex')) {
            node.setAttribute('tabindex', '0')
            node.setAttribute(AUTO, '')
          }
          if (node.hasAttribute(AUTO)) nameRegion(node, name?.(node))
        } else if (auto) {
          unnameRegion(node)
          node.removeAttribute('tabindex')
          node.removeAttribute(AUTO)
        }
      }
    },
    () => toElement(root.value),
  )
}
