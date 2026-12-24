<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { cn } from '../../../lib/cn'
import { hasModifier } from '../../../lib/direction'
import { mergeLabels } from '../../../lib/plural'
import { requireText, violation } from '../../../lib/contract'
import { focusRing } from '../../../lib/styles'
import type { BaseProps } from '../../../lib/types'
import { THEME_CORNERS, useThemeStore, type ThemeCorner } from '../../../stores/theme'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { withPinia } from '../contract'

const DEFAULT_LABELS = {
  label: 'Corner',
  round: 'Round',
  squircle: 'Squircle',
}

export interface CornerPickerProps extends BaseProps {
  /** Corner shapes to offer, in order. Unknown names are ignored. Defaults to every shape. */
  corners?: readonly ThemeCorner[]
  /** Accessible name of the radiogroup. */
  label?: string
  /** Selected corner for `v-model`. When set, the picker leaves the theme store alone. */
  modelValue?: ThemeCorner
  /** Replacements for the built-in text: the group name and the option names. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const props = withDefaults(defineProps<CornerPickerProps>(), { corners: () => THEME_CORNERS, label: undefined, modelValue: undefined, labels: undefined })


const emit = defineEmits<{ 'update:modelValue': [value: ThemeCorner] }>()

const configured = useConfigLabels('cornerPicker', DEFAULT_LABELS)
const text = computed<Record<string, string>>(() => mergeLabels<Record<string, string>>(configured.value, props.labels))
const groupName = computed(() => props.label ?? text.value.label)
const nameOf = (s: string) => text.value[s] ?? s.charAt(0).toUpperCase() + s.slice(1)

const theme = withPinia('CornerPicker', useThemeStore)
const options = computed<ThemeCorner[]>(() => {
  const list: readonly string[] = Array.isArray(props.corners) ? props.corners : []
  return list.filter((s): s is ThemeCorner => (THEME_CORNERS as readonly string[]).includes(s))
})
const selected = computed<ThemeCorner>(() => props.modelValue ?? theme.corner)
function choose(value: ThemeCorner) {
  if (props.modelValue === undefined) theme.setCorner(value)
  emit('update:modelValue', value)
}
onMounted(() => {
  requireText('CornerPicker', 'label', groupName.value, 'It names the radio group, for example "Corner".')
  if (!options.value.length) violation('CornerPicker', 'requires-corners', `requires at least one known corner shape in \`corners\` (known: ${THEME_CORNERS.join(', ')}). Unknown names are ignored, so this renders an empty group.`)
})
/** Roving tabindex: the selected option is the tab stop (or the first one when none is selected). */
const tabStop = computed(() => (options.value.includes(selected.value) ? selected.value : options.value[0]))

function onKeydown(e: KeyboardEvent, index: number) {
  if (hasModifier(e)) return
  const n = options.value.length
  const group = (e.currentTarget as HTMLElement).parentElement
  const rtl = !!group && getComputedStyle(group).direction === 'rtl'
  const forward = e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
  const backward = e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')
  const step = forward ? 1 : backward ? -1 : 0
  const jump = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
  if (!step && jump < 0) return
  e.preventDefault()
  const next = jump >= 0 ? jump : (index + step + n) % n
  choose(options.value[next])
  group?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
}
</script>

<template>
  <div data-slot="corner-picker" role="radiogroup" :aria-label="groupName" :class="cn('flex flex-wrap items-center gap-1.5', props.class)">
    <button
      v-for="(corner, i) in options"
      :key="corner"
      type="button"
      role="radio"
      data-slot="corner-picker-option"
      :data-corner-option="corner"
      :data-corner="corner"
      :aria-checked="selected === corner"
      :tabindex="tabStop === corner ? 0 : -1"
      :class="
        cn(
          'inline-flex min-h-8 cursor-pointer items-center rounded-md border px-3 text-sm font-medium pointer-coarse:min-h-11',
          selected === corner ? 'border-foreground bg-foreground text-background' : 'bg-background text-foreground hover:bg-accent',
          focusRing,
        )
      "
      @click="choose(corner)"
      @keydown="onKeydown($event, i)"
    >
      {{ nameOf(corner) }}
    </button>
  </div>
</template>
