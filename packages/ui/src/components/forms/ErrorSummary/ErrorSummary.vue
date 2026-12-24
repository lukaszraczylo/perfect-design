<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { requireText, violation } from '../../../lib/contract'
import { faCircleExclamation } from '../../../lib/icons'
import { focusRing } from '../../../lib/styles'
import Icon from '../../primitives/Icon/Icon.vue'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { FORM_CONTEXT_KEY } from '../Form/context'
import { focusField } from '../Form/focusField'

export interface ErrorSummaryProps {
  /** Errors to list. Keys are control ids, or paths when `idFor` is set. Defaults to the errors of the surrounding `Form`. */
  errors?: Record<string, string | null | undefined>
  /** Maps a key of `errors` to the control id, for example `form.fieldId`. */
  idFor?: (key: string) => string
  /** Heading text. */
  title?: string
  /** Heading level 1-6. Invalid values fall back to 2. */
  level?: 1 | 2 | 3 | 4 | 5 | 6
  /** Built-in strings. */
  labels?: { title?: string }
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ErrorSummaryProps>(), {
  errors: undefined,
  idFor: undefined,
  title: undefined,
  level: 2,
  labels: undefined,
})

// No live region: `Field` already announces its error, and a failed submit moves focus here.
const context = inject(FORM_CONTEXT_KEY, null)
const uid = useId()
const titleId = `${uid}-title`
const configured = useConfigLabels('errorSummary', { title: 'Check these fields' })
const heading = computed(() => props.title ?? props.labels?.title ?? configured.value.title)
const tag = computed(() => `h${Number.isInteger(props.level) && props.level >= 1 && props.level <= 6 ? props.level : 2}`)

// The field order can only be read from the document, after mount.
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const root = ref<HTMLElement | null>(null)

/** Order of the controls on screen; keys without a control keep their order, after the others. */
function byPosition<T extends { id: string }>(list: T[]): T[] {
  const doc = root.value?.ownerDocument ?? document
  const found = list.map((item) => ({ item, node: doc.getElementById(item.id) }))
  return found
    .sort((a, b) => {
      if (!a.node || !b.node) return a.node ? -1 : b.node ? 1 : 0
      return a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    })
    .map((entry) => entry.item)
}

const items = computed(() => {
  const own = props.errors
  const form = own ? undefined : context?.form()
  const toId = props.idFor ?? form?.fieldId ?? ((key: string) => key)
  const list = Object.entries(own ?? form?.errors ?? {})
    .filter((entry): entry is [string, string] => !!entry[1])
    .map(([key, message]) => ({ key, id: toId(key), message }))
  return mounted.value ? byPosition(list) : list
})

const unregister = context?.registerSummary(() => root.value)
onBeforeUnmount(() => unregister?.())
onMounted(() => {
  if (!props.errors && !context?.form()) {
    violation('ErrorSummary', 'requires-errors', 'requires the `errors` prop, or a surrounding `Form`. Add `:errors="..."`.')
  }
  requireText('ErrorSummary', 'title', heading.value, 'It names the summary.')
})

function go(event: MouseEvent, id: string) {
  // Also without a control: a new hash would be a navigation in an app with hash routes.
  event.preventDefault()
  const target = root.value?.ownerDocument.getElementById(id)
  if (target) focusField(target)
}

defineExpose({ focus: () => root.value?.focus() })
</script>

<template>
  <div
    v-if="items.length"
    ref="root"
    data-slot="error-summary"
    role="group"
    tabindex="-1"
    :aria-labelledby="titleId"
    :class="cn('grid min-w-0 gap-2 rounded-lg border border-destructive bg-card p-4 text-sm text-card-foreground', focusRing, props.class)"
  >
    <component :is="tag" :id="titleId" data-slot="error-summary-title" class="flex items-center gap-2 text-base font-semibold">
      <Icon :icon="faCircleExclamation" class="shrink-0 text-destructive" />
      {{ heading }}
    </component>
    <ul data-slot="error-summary-list" class="grid gap-1 ps-6">
      <li v-for="item in items" :key="item.key" data-slot="error-summary-item" class="list-disc">
        <a
          data-slot="error-summary-link"
          :href="`#${item.id}`"
          :class="cn('inline-block min-h-6 rounded-sm py-0.5 font-medium text-destructive underline underline-offset-4 wrap-anywhere', focusRing)"
          @click="go($event, item.id)"
          >{{ item.message }}</a
        >
      </li>
    </ul>
  </div>
</template>
