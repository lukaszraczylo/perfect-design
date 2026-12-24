<script setup lang="ts">
import { computed, useAttrs, type HTMLAttributes } from 'vue'
import {
  DialogClose as RekaClose,
  DialogContent as RekaContent,
  DialogOverlay as RekaOverlay,
  DialogPortal as RekaPortal,
  useForwardPropsEmits,
  type DialogContentEmits,
  type DialogContentProps,
} from 'reka-ui'
import { faXmark } from '../../../lib/icons'
import { cn } from '../../../lib/cn'
import { RequiredPartsProbe, useRequiredParts } from '../../../lib/contract'
import { focusRing } from '../../../lib/styles'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { normalizeOverlayTone, type OverlayTone } from '../overlayTone'
import { useStickyClose } from '../Dialog/useStickyClose'
import { keepOpenForLayersAbove, useReturnFocus } from '../Dialog/contentEvents'
import { sheetSides, sheetSizes, sheetVariantNames, sheetVariants, type SheetSide, type SheetSize, type SheetVariant } from './variants'
import Icon from '../../primitives/Icon/Icon.vue'

export interface SheetContentOwnProps {
  class?: HTMLAttributes['class']
  /** Edge the sheet slides in from. */
  side?: SheetSide
  /** Width (left/right) or height (top/bottom) preset. */
  size?: SheetSize
  /** Show the built-in close (X) button. */
  showClose?: boolean
  /** Accessible name of the close (X) button. Also read from a ConfigProvider as `dialog.close`. A blank value keeps the default. */
  closeLabel?: string
  /** Floating card look: margin to the viewport edges, rounded corners, full border. */
  inset?: boolean
  /** `default` padded panel, or `flush` for content that runs edge to edge. */
  variant?: SheetVariant
  /** Border colour for a danger, warning, success or info sheet. The title and actions must still say it in words. */
  tone?: OverlayTone
}

export type SheetContentProps = DialogContentProps & SheetContentOwnProps

const props = withDefaults(defineProps<SheetContentProps>(), {
  side: 'right',
  size: 'md',
  showClose: true,
  inset: false,
  variant: 'default',
  tone: 'neutral',
})
defineOptions({ inheritAttrs: false })

const attrs = useAttrs()
useRequiredParts('SheetContent', [{ part: 'SheetTitle', orAttrs: ['aria-label', 'aria-labelledby'], hint: 'Wrap it in VisuallyHidden if it must not be visible.' }], attrs)

const emits = defineEmits<DialogContentEmits>()

const delegated = computed(() => {
  const { class: _c, side: _s, size: _z, showClose: _x, closeLabel: _l, inset: _i, variant: _v, tone: _t, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)
const returnFocus = useReturnFocus()
const stickyClose = useStickyClose()
// Precedence: `closeLabel` prop, then a surrounding ConfigProvider (`dialog.close`), then the English default.
const configured = useConfigLabels('dialog', { close: 'Close' })
const closeName = computed(() => props.closeLabel?.trim() || configured.value.close)

// The header and a bare title stay clear of the close button (a flush sheet sets its own padding).
const closeClearance = '[&_[data-slot=sheet-header]]:pe-6 [&>[data-slot=sheet-title]]:pe-6 pointer-coarse:[&_[data-slot=sheet-header]]:pe-8 pointer-coarse:[&>[data-slot=sheet-title]]:pe-8'
// With a SheetBody (alone or inside a form) only the body scrolls.
const bodyLayout =
  'has-[>[data-slot=sheet-body]]:overflow-hidden has-[>form>[data-slot=sheet-body]]:overflow-hidden [&>form:has(>[data-slot=sheet-body])]:flex [&>form:has(>[data-slot=sheet-body])]:min-h-0 [&>form:has(>[data-slot=sheet-body])]:flex-1 [&>form:has(>[data-slot=sheet-body])]:flex-col [&>form:has(>[data-slot=sheet-body])]:gap-4'
const sideKey = computed<SheetSide>(() => (sheetSides.includes(props.side) ? props.side : 'right'))
const sizeKey = computed<SheetSize>(() => (sheetSizes.includes(props.size) ? props.size : 'md'))
const variantKey = computed<SheetVariant>(() => (sheetVariantNames.includes(props.variant) ? props.variant : 'default'))
const toneKey = computed<OverlayTone>(() => normalizeOverlayTone(props.tone))
</script>

<template>
  <RekaPortal>
    <RekaOverlay
      data-slot="sheet-overlay"
      class="fixed inset-0 z-(--z-modal) bg-scrim data-[state=open]:animate-ds-fade-in data-[state=closed]:animate-ds-fade-out"
    />
    <RekaContent
      data-slot="sheet-content"
      :data-side="sideKey"
      :data-inset="inset ? '' : undefined"
      :data-variant="variantKey === 'default' ? undefined : variantKey"
      :data-tone="toneKey === 'neutral' ? undefined : toneKey"
      v-bind="{ ...$attrs, ...forwarded }"
      :class="cn(sheetVariants({ side: sideKey, size: sizeKey, inset, variant: variantKey, tone: toneKey }), bodyLayout, showClose && variantKey === 'default' && closeClearance, props.class)"
      @open-auto-focus="returnFocus.onOpenAutoFocus"
      @close-auto-focus="returnFocus.onCloseAutoFocus"
      @interact-outside="keepOpenForLayersAbove"
      @scroll="stickyClose.onScroll"
    >
      <RequiredPartsProbe owner="SheetContent" />
      <slot />
      <RekaClose
        v-if="showClose"
        data-slot="sheet-close-x"
        :aria-label="closeName"
        :class="cn('absolute end-4 top-4 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 pointer-coarse:size-10 forced-colors:opacity-100', focusRing, stickyClose.class.value)"
        :style="stickyClose.style.value"
        @vue:mounted="stickyClose.onButtonMounted"
      >
        <Icon :icon="faXmark" />
      </RekaClose>
    </RekaContent>
  </RekaPortal>
</template>
