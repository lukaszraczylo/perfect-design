<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch, type HTMLAttributes } from 'vue'
import { ListboxRoot, useForwardPropsEmits, type ListboxRootEmits, type ListboxRootProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { mergeLabels, pluralText, type PluralLabel } from '../../../lib/plural'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import { RequiredPartsProbe, useRequiredParts } from '../../../lib/contract'
import { useInheritedDirection } from '../../../lib/use-direction'
import { provideCommand } from './commandContext'
import { commandVariants, normalizeCommandSize, normalizeCommandVariant, type CommandSize, type CommandVariant } from './variants'

/** Status text read to screen readers while the user types. `results` has `{count}`; add `resultsOne`, `resultsFew` and the other plural forms a language needs. */
export type CommandLabels = { noResults: string; loading?: string } & PluralLabel<'results'>

const DEFAULT_LABELS = { noResults: 'No results found.', loading: 'Loading results…', results: '{count} results available', resultsOne: '{count} result available' }

export interface CommandOwnProps {
  class?: HTMLAttributes['class']
  /** Filter items by the search text (default). Turn off to filter yourself (async search). */
  shouldFilter?: boolean
  /** `palette` (default) fills its surface; `inline` adds a border and light shadow for use in a page. */
  variant?: CommandVariant
  /** Density of the search row, rows and list height: `sm`, `md` (default) or `lg`. */
  size?: CommandSize
  /** Status text for i18n: `noResults`, `loading`, and `results` with `{count}` plus plural forms (`resultsOne`, `resultsFew`). Also read from a ConfigProvider as `command.*`. */
  labels?: Partial<CommandLabels>
}

export type CommandProps = ListboxRootProps & CommandOwnProps

const props = withDefaults(defineProps<CommandProps>(), {
  shouldFilter: true,
  variant: 'palette',
  size: 'md',
  highlightOnHover: true,
  loop: true,
})
const emits = defineEmits<ListboxRootEmits>()
/** Search text, shared with CommandInput (v-model:search). */
const search = defineModel<string>('search', { default: '' })

const delegated = computed(() => {
  const { class: _c, shouldFilter: _f, variant: _v, size: _s, labels: _l, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)
const dir = useInheritedDirection(() => props.dir)

useRequiredParts('Command', [{ part: 'CommandEmpty', hint: 'Render <CommandEmpty> inside the list so an empty search result is announced (it has a default message).' }])
// Precedence per string: `labels` prop, then a surrounding ConfigProvider (`command.*`), then the English default.
const config = useConfig()
const configured = useConfigLabels('command', DEFAULT_LABELS, ['results'])
const text = computed(() => {
  const merged = mergeLabels(configured.value, props.labels, ['results'])
  return { ...merged, noResults: merged.noResults || DEFAULT_LABELS.noResults, loading: merged.loading || DEFAULT_LABELS.loading }
})
const command = provideCommand({ search, shouldFilter: computed(() => props.shouldFilter), size: computed(() => normalizeCommandSize(props.size)), text })
const variantKey = computed(() => normalizeCommandVariant(props.variant))
// Visually hidden live region: reports loading, then the result count while the user types (not in the listbox, where only options are allowed).
const statusText = computed(() => {
  if (command.loading.size) return text.value.loading
  if (!search.value.trim()) return ''
  const n = command.visible.size
  return n === 0 ? text.value.noResults : pluralText(text.value, 'results', n, config.value.locale)
})

const root = useTemplateRef<{ $el: HTMLElement; highlightedElement: HTMLElement | null; highlightFirstItem: () => void }>('root')
// Keep the first remaining item highlighted so Enter always runs the best match.
watch(search, () => nextTick(() => root.value?.highlightFirstItem()))
// Results can arrive after the search text. Without a search field, highlighting would move focus, so it is left alone.
watch(
  () => [...command.visible].join(' '),
  () =>
    nextTick(() => {
      const list = root.value
      if (!list?.$el.querySelector?.('[data-slot="command-input"]') || list.highlightedElement?.isConnected) return
      list.highlightFirstItem()
    }),
)

defineExpose({ highlightFirstItem: () => root.value?.highlightFirstItem() })
</script>

<template>
  <ListboxRoot
    ref="root"
    data-slot="command"
    :data-variant="variantKey === 'palette' ? undefined : variantKey"
    :data-size="command.size.value === 'md' ? undefined : command.size.value"
    v-bind="forwarded"
    :dir="dir"
    :class="cn(commandVariants({ variant: variantKey }), props.class)"
  >
    <RequiredPartsProbe owner="Command" />
    <slot />
    <div data-slot="command-status" role="status" class="sr-only">{{ statusText }}</div>
  </ListboxRoot>
</template>
