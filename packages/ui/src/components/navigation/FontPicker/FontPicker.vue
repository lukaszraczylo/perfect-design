<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { cn } from '../../../lib/cn'
import { hasModifier } from '../../../lib/direction'
import { mergeLabels } from '../../../lib/plural'
import { requireText, violation } from '../../../lib/contract'
import { focusRing } from '../../../lib/styles'
import type { BaseProps } from '../../../lib/types'
import { THEME_FONTS, useThemeStore, type ThemeFont } from '../../../stores/theme'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { withPinia } from '../contract'

const DEFAULT_LABELS = {
  label: 'Font',
  default: 'Plex',
  system: 'System',
  humanist: 'Humanist',
  geometric: 'Geometric',
  grotesque: 'Grotesque',
  rounded: 'Rounded',
  serif: 'Serif',
  slab: 'Slab',
  mono: 'Mono',
}

export interface FontPickerProps extends BaseProps {
  /** Font families to offer, in order. Unknown names are ignored. Defaults to every family. */
  fonts?: readonly ThemeFont[]
  /** Accessible name of the radiogroup. */
  label?: string
  /** Selected font for `v-model`. When set, the picker leaves the theme store alone. */
  modelValue?: ThemeFont
  /** Replacements for the built-in text: the group name and the option names. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const props = withDefaults(defineProps<FontPickerProps>(), { fonts: () => THEME_FONTS, label: undefined, modelValue: undefined, labels: undefined })


const emit = defineEmits<{ 'update:modelValue': [value: ThemeFont] }>()

const configured = useConfigLabels('fontPicker', DEFAULT_LABELS)
const text = computed<Record<string, string>>(() => mergeLabels<Record<string, string>>(configured.value, props.labels))
const groupName = computed(() => props.label ?? text.value.label)
const nameOf = (s: string) => text.value[s] ?? s.charAt(0).toUpperCase() + s.slice(1)

const theme = withPinia('FontPicker', useThemeStore)
const options = computed<ThemeFont[]>(() => {
  const list: readonly string[] = Array.isArray(props.fonts) ? props.fonts : []
  return list.filter((s): s is ThemeFont => (THEME_FONTS as readonly string[]).includes(s))
})
const selected = computed<ThemeFont>(() => props.modelValue ?? theme.font)
function choose(value: ThemeFont) {
  if (props.modelValue === undefined) theme.setFont(value)
  emit('update:modelValue', value)
}
onMounted(() => {
  requireText('FontPicker', 'label', groupName.value, 'It names the radio group, for example "Font".')
  if (!options.value.length) violation('FontPicker', 'requires-fonts', `requires at least one known font in \`fonts\` (known: ${THEME_FONTS.join(', ')}). Unknown names are ignored, so this renders an empty group.`)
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
  <div data-slot="font-picker" role="radiogroup" :aria-label="groupName" :class="cn('flex flex-wrap items-center gap-1.5', props.class)">
    <button
      v-for="(font, i) in options"
      :key="font"
      type="button"
      role="radio"
      data-slot="font-picker-option"
      :data-font-option="font"
      :data-font="font"
      :aria-checked="selected === font"
      :tabindex="tabStop === font ? 0 : -1"
      :class="
        cn(
          'inline-flex min-h-8 cursor-pointer items-center rounded-md border px-3 text-sm font-medium pointer-coarse:min-h-11',
          selected === font ? 'border-foreground bg-foreground text-background' : 'bg-background text-foreground hover:bg-accent',
          focusRing,
        )
      "
      @click="choose(font)"
      @keydown="onKeydown($event, i)"
    >
      {{ nameOf(font) }}
    </button>
  </div>
</template>
