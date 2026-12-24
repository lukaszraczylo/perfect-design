/** True when the element is laid out right to left. False on the server and before mount. */
export function isRtl(el: Element | null | undefined): boolean {
  return !!el && typeof getComputedStyle === 'function' && getComputedStyle(el).direction === 'rtl'
}

/** True when Alt, Ctrl or Meta is held: the key belongs to the browser or the system (Alt+Left is Back), not to a widget. */
export function hasModifier(event: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey'>): boolean {
  return event.altKey || event.ctrlKey || event.metaKey
}
