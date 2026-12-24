<script setup lang="ts">
import { computed } from 'vue'
import { DropdownMenuRoot, useForwardPropsEmits, type DropdownMenuRootEmits, type DropdownMenuRootProps } from 'reka-ui'
import { useInheritedDirection } from '../../../lib/use-direction'
import { provideMenuLook } from '../menuContext'
import type { MenuDensity, MenuSize } from '../menuStyles'

export type DropdownMenuProps = DropdownMenuRootProps & { density?: MenuDensity; size?: MenuSize }

const props = defineProps<DropdownMenuProps>()
const emits = defineEmits<DropdownMenuRootEmits>()

const delegated = computed(() => {
  const { density: _d, size: _s, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)

const dir = useInheritedDirection(() => props.dir)

provideMenuLook(props)
</script>

<template>
  <DropdownMenuRoot v-bind="forwarded" :dir="dir">
    <slot />
  </DropdownMenuRoot>
</template>
