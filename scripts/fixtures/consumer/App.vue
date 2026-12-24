<script setup lang="ts">
import { Button, Input } from '@perfect-design/ui'
import type { ButtonProps, DialogTitle } from '@perfect-design/ui'

defineProps<{ size?: ButtonProps['size']; placeholder?: string }>()
export type Title = typeof DialogTitle
</script>

<template>
  <Button :size="size">Save sample</Button>
  <Input :placeholder="placeholder" />
  <!-- Registered globally, without an import: the global types entry still checks the props. -->
  <Badge variant="outline">Sample</Badge>
  <!-- @vue-expect-error an unknown variant is rejected -->
  <Badge variant="nope">Sample</Badge>
</template>
