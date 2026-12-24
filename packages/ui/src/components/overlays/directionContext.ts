import { inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import { useInheritedDirection, type Direction } from '../../lib/use-direction'

const KEY: InjectionKey<ComputedRef<Direction | undefined>> = Symbol('pd-overlay-direction')

/** For roots whose reka part has no `dir` of its own: the content reads it with `useOverlayDirection`. */
export function provideOverlayDirection(own: () => string | undefined): void {
  provide(KEY, useInheritedDirection(own))
}

export function useOverlayDirection(): ComputedRef<Direction | undefined> | undefined {
  return inject(KEY, undefined)
}
