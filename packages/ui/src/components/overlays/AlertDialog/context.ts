import { inject, type InjectionKey, type Ref } from 'vue'
import type { OverlayTone } from '../overlayTone'

/** Provided by `AlertDialogContent`: lets `AlertDialogAction` default to a destructive button in a `danger` dialog. */
export const ALERT_DIALOG_TONE_KEY: InjectionKey<() => OverlayTone> = Symbol('perfect-design:alert-dialog-tone')

export const useAlertDialogTone = (): OverlayTone => inject(ALERT_DIALOG_TONE_KEY, null)?.() ?? 'neutral'

/** True while an async `AlertDialogAction` runs; Cancel and Escape wait for it. */
export const ALERT_DIALOG_PENDING_KEY: InjectionKey<Ref<boolean>> = Symbol('perfect-design:alert-dialog-pending')
