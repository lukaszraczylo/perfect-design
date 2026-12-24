const NATIVE = 'input:not([type=hidden]),select,textarea,button,a[href]'
// In order: the chosen option of a group, then the first part that takes focus.
const INSIDE = [
  '[role=radio][aria-checked=true],input[type=radio]:checked',
  'input:not([type=hidden]):not([aria-hidden=true]):not([tabindex="-1"]),select:not([aria-hidden=true]),textarea,button:not([tabindex="-1"]),[tabindex]:not([tabindex="-1"])',
  '[role=radio],[role=tab],button',
]

/** Focuses the control at `element`, or the part of a composite control that takes focus. */
export function focusField(element: Element): void {
  let target = element
  if (!element.matches(NATIVE)) {
    for (const selector of INSIDE) {
      const found = [...element.querySelectorAll(selector)].find((node) => !node.matches(':disabled'))
      if (found) {
        target = found
        break
      }
    }
  }
  ;(target as HTMLElement).focus()
}
