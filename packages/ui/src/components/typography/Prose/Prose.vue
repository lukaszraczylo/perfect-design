<script setup lang="ts">
import { computed, ref } from 'vue'
import { Primitive, type PrimitiveProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import type { BaseProps } from '../../../lib/types'
import { useFocusableScrollers } from '../../primitives/ScrollArea/scrollable'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { proseVariants, type ProseDensity, type ProseSize, type ProseTone } from './variants'

export interface ProseProps extends BaseProps {
  /** Base font size of the content block: `xs` 13px, `sm` 14px, `base`/`md` 16px, `lg` 18px, `xl` 20px. */
  size?: ProseSize
  /** `default`, `inverted` (foreground/background swapped) or `dark` (forces the dark palette). Both add a padded rounded surface. */
  tone?: ProseTone
  /** Vertical rhythm of headings, paragraphs, lists, code and tables: `compact`, `default` or `relaxed` (also raises line height). Unknown values fall back to `default`. */
  density?: ProseDensity
  /** Limit line length to a readable measure (`max-w-prose`, 65ch). */
  measure?: boolean
  as?: PrimitiveProps['as']
  asChild?: boolean
}

const props = withDefaults(defineProps<ProseProps>(), { size: 'base', tone: 'default', density: 'default', measure: false, as: 'div' })
const root = ref<unknown>(null)
// Wide `pre` blocks and tables scroll inside the prose; make them keyboard reachable only while they overflow.
const text = useConfigLabels('prose', { code: 'Code block', table: 'Table' })
// Landmarks need distinct names, so later blocks of one kind are numbered.
useFocusableScrollers(root, 'pre, table', (node) => {
  const kind = node.tagName === 'TABLE' ? 'table' : 'code'
  const same = [...(node.closest('[data-slot="prose"]')?.querySelectorAll(node.tagName) ?? [])]
  const index = same.indexOf(node)
  return index > 0 ? `${text.value[kind]} ${index + 1}` : text.value[kind]
})
const classes = computed(() => cn(proseVariants({ size: props.size, tone: props.tone, density: props.density, measure: props.measure }), props.class))
</script>

<template>
  <Primitive ref="root" data-slot="prose" :as="as" :as-child="asChild" :class="classes">
    <slot />
  </Primitive>
</template>
