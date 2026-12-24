<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { cn } from '../../../lib/cn'
import { hasModifier } from '../../../lib/direction'
import { mergeLabels } from '../../../lib/plural'
import { CODE_THEME_MODES } from '../../../lib/code-themes'
import { requireText, violation } from '../../../lib/contract'
import { focusRing } from '../../../lib/styles'
import type { BaseProps } from '../../../lib/types'
import { THEME_CODE_THEMES, useThemeStore, type ThemeCodeTheme } from '../../../stores/theme'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { withPinia } from '../contract'

const DEFAULT_LABELS = {
  label: 'Code theme',
  default: 'Follow palette',
  dark: 'dark',
  light: 'light',
}

export interface CodeThemePickerProps extends BaseProps {
  /** Code themes to offer, in order. Unknown names are ignored. Defaults to `default` plus every theme. */
  themes?: readonly ThemeCodeTheme[]
  /** Accessible name of the radiogroup. */
  label?: string
  /** Selected code theme for `v-model`. When set, the picker leaves the theme store alone. */
  modelValue?: ThemeCodeTheme
  /** Replacements for the built-in text: the group name and the option names. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const props = withDefaults(defineProps<CodeThemePickerProps>(), { themes: () => THEME_CODE_THEMES, label: undefined, modelValue: undefined, labels: undefined })

const modeOf = (s: ThemeCodeTheme) => (s === 'default' ? '' : CODE_THEME_MODES[s])

const emit = defineEmits<{ 'update:modelValue': [value: ThemeCodeTheme] }>()

const configured = useConfigLabels('codeThemePicker', DEFAULT_LABELS)
const text = computed<Record<string, string>>(() => mergeLabels<Record<string, string>>(configured.value, props.labels))
const groupName = computed(() => props.label ?? text.value.label)
const nameOf = (s: string) => text.value[s] ?? s.charAt(0).toUpperCase() + s.slice(1)

const theme = withPinia('CodeThemePicker', useThemeStore)
const options = computed<ThemeCodeTheme[]>(() => {
  const list: readonly string[] = Array.isArray(props.themes) ? props.themes : []
  return list.filter((s): s is ThemeCodeTheme => (THEME_CODE_THEMES as readonly string[]).includes(s))
})
const selected = computed<ThemeCodeTheme>(() => props.modelValue ?? theme.codeTheme)
function choose(value: ThemeCodeTheme) {
  if (props.modelValue === undefined) theme.setCodeTheme(value)
  emit('update:modelValue', value)
}
onMounted(() => {
  requireText('CodeThemePicker', 'label', groupName.value, 'It names the radio group, for example "Code theme".')
  if (!options.value.length) violation('CodeThemePicker', 'requires-themes', `requires at least one known theme in \`themes\` (known: ${THEME_CODE_THEMES.join(', ')}). Unknown names are ignored, so this renders an empty group.`)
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
  <div data-slot="code-theme-picker" role="radiogroup" :aria-label="groupName" :class="cn('flex flex-wrap items-center gap-1.5', props.class)">
    <button
      v-for="(codeTheme, i) in options"
      :key="codeTheme"
      type="button"
      role="radio"
      data-slot="code-theme-picker-option"
      :data-code-theme-option="codeTheme"
      :aria-checked="selected === codeTheme"
      :tabindex="tabStop === codeTheme ? 0 : -1"
      :class="
        cn(
          'inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm font-medium pointer-coarse:min-h-11',
          selected === codeTheme ? 'border-foreground bg-foreground text-background' : 'bg-background text-foreground hover:bg-accent',
          focusRing,
        )
      "
      @click="choose(codeTheme)"
      @keydown="onKeydown($event, i)"
    >
      <span
        v-if="codeTheme !== 'default'"
        data-slot="code-theme-picker-swatch"
        :data-code-theme="codeTheme"
        aria-hidden="true"
        class="flex items-center gap-0.5 rounded-sm border bg-(--code-bg) p-1"
      >
        <span class="h-1.5 w-2 rounded-full bg-(--code-keyword)" />
        <span class="h-1.5 w-3 rounded-full bg-(--code-string)" />
        <span class="h-1.5 w-1.5 rounded-full bg-(--code-number)" />
      </span>
      {{ nameOf(codeTheme) }}<template v-if="modeOf(codeTheme)"> ({{ text[modeOf(codeTheme)] }})</template>
    </button>
  </div>
</template>
