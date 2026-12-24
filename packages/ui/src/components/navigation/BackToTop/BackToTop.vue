<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useWindowScroll } from '../../../lib/use-helpers'
import { faArrowUp } from '../../../lib/icons'
import { cn } from '../../../lib/cn'
import type { BaseProps } from '../../../lib/types'
import { resolveElement } from '../contract'
import Button from '../../primitives/Button/Button.vue'
import Icon from '../../primitives/Icon/Icon.vue'
import { useConfigText } from '../../layout/ConfigProvider/config'
import {
  BACK_TO_TOP_BUTTON_SIZE,
  BACK_TO_TOP_SIZES,
  BACK_TO_TOP_VARIANTS,
  backToTopVariants,
  type BackToTopSize,
  type BackToTopVariant,
} from './variants'

export interface BackToTopProps extends BaseProps {
  /** Scroll distance in px after which the button appears. Invalid or negative values fall back to 300. */
  threshold?: number
  /** Accessible name. */
  label?: string
  /** Smooth scrolling (ignored when the user prefers reduced motion). */
  smooth?: boolean
  /** `button` (default, icon-only circle) or `pill` (arrow plus the visible label). Unknown values fall back to `button`. */
  variant?: BackToTopVariant
  /** `sm`, `md` (default) or `lg`: 36px, 44px and 56px circles, or 32px, 36px and 44px high pills. Unknown values fall back to `md`. */
  size?: BackToTopSize
  /** Scroll container to follow and scroll, as a CSS selector or an element. The window when omitted. */
  target?: string | HTMLElement | null
}

const props = withDefaults(defineProps<BackToTopProps>(), { threshold: 300, label: undefined, smooth: true, variant: 'button', size: 'md' })
const text = useConfigText('backToTop', props, { label: 'Back to top' })
defineSlots<{ default?: () => unknown }>()

const { y: windowY } = useWindowScroll()
const containerY = ref(0)
const hasTarget = computed(() => props.target !== undefined && props.target !== null && props.target !== '')
const readContainer = () => (containerY.value = resolveElement(props.target)?.scrollTop ?? 0)
// Scroll events do not bubble: capture them on the document so a container that renders later is still followed.
function onScroll(e: Event) {
  if (hasTarget.value && e.target === resolveElement(props.target)) readContainer()
}
onMounted(() => {
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  readContainer()
})
onBeforeUnmount(() => document.removeEventListener('scroll', onScroll, { capture: true }))
watch(() => props.target, readContainer)
const y = computed(() => (hasTarget.value ? containerY.value : windowY.value))
const variant = computed<BackToTopVariant>(() => (BACK_TO_TOP_VARIANTS.includes(props.variant as BackToTopVariant) ? (props.variant as BackToTopVariant) : 'button'))
const size = computed<BackToTopSize>(() => (BACK_TO_TOP_SIZES.includes(props.size as BackToTopSize) ? (props.size as BackToTopSize) : 'md'))
const buttonSize = computed(() => BACK_TO_TOP_BUTTON_SIZE[variant.value][size.value])
const classes = computed(() => cn(backToTopVariants({ variant: variant.value, size: size.value }), props.class))

const limit = computed(() => (Number.isFinite(props.threshold) && props.threshold >= 0 ? props.threshold : 300))
const visible = computed(() => y.value > limit.value)

const root = ref<{ $el?: Element } | null>(null)
// A focused control that unmounts drops focus to <body>; hand it to the top of the page instead.
watch(
  visible,
  (v) => {
    const el = root.value?.$el
    if (v || !(el instanceof HTMLElement) || !el.contains(document.activeElement)) return
    const top = resolveElement(props.target) ?? document.querySelector<HTMLElement>('main, [role="main"]') ?? document.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6')
    if (!top) return
    if (!top.hasAttribute('tabindex')) top.setAttribute('tabindex', '-1')
    top.focus({ preventScroll: true })
  },
  { flush: 'pre' },
)

function toTop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const container = hasTarget.value ? resolveElement(props.target) : window
  container?.scrollTo({ top: 0, behavior: props.smooth && !reduce ? 'smooth' : 'auto' })
}
</script>

<template>
  <Button
    v-if="visible"
    ref="root"
    data-slot="back-to-top"
    variant="secondary"
    :data-variant="variant"
    :data-size="size"
    :size="buttonSize"
    :aria-label="text.label"
    :title="text.label"
    :class="classes"
    @click="toTop"
  >
    <slot><Icon :icon="faArrowUp" /><span v-if="variant === 'pill'" data-slot="back-to-top-label">{{ text.label }}</span></slot>
  </Button>
</template>
