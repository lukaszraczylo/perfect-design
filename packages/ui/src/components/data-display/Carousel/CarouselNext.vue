<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '../../../lib/cn'
import { faChevronRight } from '../../../lib/icons'
import type { BaseProps } from '../../../lib/types'
import Button from '../../primitives/Button/Button.vue'
import Icon from '../../primitives/Icon/Icon.vue'
import { useCarouselContext } from './context'
import { useConfigText } from '../../layout/ConfigProvider/config'

export interface CarouselNextProps extends BaseProps {
  /** Accessible name. */
  label?: string
}

const props = withDefaults(defineProps<CarouselNextProps>(), { label: undefined })
const text = useConfigText('carouselNext', props, { label: 'Next slide' })
const ctx = useCarouselContext('CarouselNext')

const classes = computed(() =>
  cn(
    'absolute z-10 rounded-full',
    ctx.orientation.value === 'horizontal' ? 'top-1/2 end-2 -translate-y-1/2' : 'bottom-2 left-1/2 -translate-x-1/2',
    props.class,
  ),
)
</script>

<template>
  <Button
    data-slot="carousel-next"
    variant="outline"
    size="icon-sm"
    :aria-label="text.label"
    :disabled="!ctx.canNext.value"
    :class="classes"
    @click="ctx.next()"
  >
    <slot><Icon :icon="faChevronRight" :class="ctx.orientation.value === 'vertical' ? 'rotate-90' : 'rtl:rotate-180'" /></slot>
  </Button>
</template>
