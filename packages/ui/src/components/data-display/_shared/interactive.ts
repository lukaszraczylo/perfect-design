const CONTROLS =
  'a[href],button,input,select,textarea,summary,audio[controls],video[controls],[contenteditable]:not([contenteditable=false]),[role=button],[role=link],[role=checkbox],[role=switch],[role=menuitem],[role=combobox],[role=slider],[role=textbox]'
const NOT_TEXT = ['button', 'checkbox', 'radio', 'submit', 'reset', 'image', 'file', 'color']

/** The interactive element between `target` and `host` (both excluded from being the host itself), if any. */
export function innerControl(target: EventTarget | null, host: Element | null): HTMLElement | null {
  if (!(target instanceof Element) || !host || target === host) return null
  const control = target.closest<HTMLElement>(CONTROLS)
  return control && control !== host && host.contains(control) ? control : null
}

/** True when the control uses the arrow and Home/End keys itself. */
export function isTextEntry(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement) return !NOT_TEXT.includes(el.type)
  return el.matches('select,textarea,audio,video,[contenteditable],[role=combobox],[role=slider],[role=textbox]')
}
