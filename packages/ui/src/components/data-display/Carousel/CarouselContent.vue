<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, useTemplateRef } from 'vue'
import { cn } from '../../../lib/cn'
import { useRegisterPart } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { useCarouselContext } from './context'
import { carouselContentVariants } from './variants'

export interface CarouselContentProps extends BaseProps {
  /** Accessible name of the scrolling track. Defaults to the Carousel `labels.track` (`Slides`). */
  label?: string
}

const props = defineProps<CarouselContentProps>()
const ctx = useCarouselContext('CarouselContent')
useRegisterPart('Carousel', 'CarouselContent')
const el = useTemplateRef<HTMLElement>('el')

onMounted(() => (ctx.contentEl.value = el.value))
onBeforeUnmount(() => (ctx.contentEl.value = null))
onUpdated(() => ctx.sortSlides())

const classes = computed(() => cn(carouselContentVariants({ orientation: ctx.orientation.value }), props.class))
</script>

<template>
  <div
    ref="el"
    data-slot="carousel-content"
    tabindex="0"
    role="group"
    :aria-label="label ?? ctx.text.value.track"
    :aria-live="ctx.live.value"
    :aria-atomic="false"
    :data-orientation="ctx.orientation.value"
    :class="classes"
    @scroll.passive="ctx.onScroll"
  >
    <slot />
  </div>
</template>
