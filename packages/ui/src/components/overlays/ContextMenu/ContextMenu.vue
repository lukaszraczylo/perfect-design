<script setup lang="ts">
import { computed } from 'vue'
import { ContextMenuRoot, useForwardPropsEmits, type ContextMenuRootEmits, type ContextMenuRootProps } from 'reka-ui'
import { useInheritedDirection } from '../../../lib/use-direction'
import { provideMenuLook } from '../menuContext'
import type { MenuDensity, MenuSize } from '../menuStyles'

export type ContextMenuProps = ContextMenuRootProps & { density?: MenuDensity; size?: MenuSize }

const props = defineProps<ContextMenuProps>()
const emits = defineEmits<ContextMenuRootEmits>()

const delegated = computed(() => {
  const { density: _d, size: _s, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)

const dir = useInheritedDirection(() => props.dir)

provideMenuLook(props)
</script>

<template>
  <ContextMenuRoot v-bind="forwarded" :dir="dir">
    <slot />
  </ContextMenuRoot>
</template>
