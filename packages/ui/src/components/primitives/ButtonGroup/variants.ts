import { cva, type VariantProps } from '../../../lib/cva'

/** Joins direct children: inner corners squared, one shared border between neighbours. */
export const buttonGroupVariants = cva('isolate inline-flex w-fit [&>*]:relative [&>*]:rounded-none [&>*:focus-visible]:z-10', {
  variants: {
    orientation: {
      horizontal:
        'flex-row items-stretch [&>*:first-child]:rounded-s-md [&>*:last-child]:rounded-e-md [&>*:not(:first-child)]:border-s [&>*:not(:last-child)]:border-e-0',
      vertical:
        'flex-col items-stretch [&>*:first-child]:rounded-t-md [&>*:last-child]:rounded-b-md [&>*:not(:first-child)]:border-t [&>*:not(:last-child)]:border-b-0',
    },
  },
  defaultVariants: { orientation: 'horizontal' },
})

export type ButtonGroupVariants = VariantProps<typeof buttonGroupVariants>
export type ButtonGroupOrientation = NonNullable<ButtonGroupVariants['orientation']>
export const BUTTON_GROUP_ORIENTATIONS: readonly ButtonGroupOrientation[] = ['horizontal', 'vertical']
