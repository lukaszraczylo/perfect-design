import type { InjectionKey } from 'vue'

/** The trigger hands the Select its element: the one part inside the form, needed for reset and required. */
export const SELECT_TRIGGER_KEY: InjectionKey<(element: HTMLElement) => void> = Symbol('perfect-design:select-trigger')
