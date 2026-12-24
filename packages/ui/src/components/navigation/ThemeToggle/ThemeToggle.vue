<script setup lang="ts">
import { computed } from 'vue'
import { faDesktop, faMoon, faSun } from '../../../lib/icons'
import type { IconDefinition } from '../../../lib/icons-tools'
import { cn } from '../../../lib/cn'
import { hasModifier } from '../../../lib/direction'
import { mergeLabels } from '../../../lib/plural'
import { focusRing } from '../../../lib/styles'
import type { BaseProps } from '../../../lib/types'
import { useThemeStore, type ThemeMode } from '../../../stores/theme'
import Button from '../../primitives/Button/Button.vue'
import Icon from '../../primitives/Icon/Icon.vue'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import { withPinia } from '../contract'
import {
  THEME_TOGGLE_SIZES,
  THEME_TOGGLE_VARIANTS,
  themeSegmentVariants,
  themeSegmentedVariants,
  themeSwitchThumbVariants,
  themeSwitchVariants,
  type ThemeToggleSize,
  type ThemeToggleVariant,
} from './variants'

const DEFAULT_LABELS = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
  announce: 'Theme: {mode}. Switch to {next}.',
  switchLabel: 'Dark mode',
  groupLabel: 'Theme',
}

export interface ThemeToggleProps extends BaseProps {
  /**
   * `icon` is a square icon-only button; `button` also shows the current mode name; `switch` is a light and dark switch;
   * `segmented` is a radio group of light, dark and system. Unknown values fall back to `icon`.
   */
  variant?: ThemeToggleVariant
  /** `sm`, `md` (default) or `lg`. Unknown values fall back to `md`. */
  size?: ThemeToggleSize
  /** Accessible name of the `switch` (default "Dark mode") and of the `segmented` group (default "Theme"). */
  label?: string
  /** Colour mode for `v-model`. When set, the toggle leaves the theme store alone. */
  modelValue?: ThemeMode
  /** Replacements for the built-in text. In `announce`, `{mode}` is the current name, `{next}` the next one in lower case and `{nextName}` as written. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const props = withDefaults(defineProps<ThemeToggleProps>(), { variant: 'icon', size: 'md', label: undefined, modelValue: undefined, labels: undefined })
const emit = defineEmits<{ 'update:modelValue': [value: ThemeMode] }>()

const MODES: Record<ThemeMode, { icon: IconDefinition; next: ThemeMode }> = {
  light: { icon: faSun, next: 'dark' },
  dark: { icon: faMoon, next: 'system' },
  system: { icon: faDesktop, next: 'light' },
}
const ORDER: ThemeMode[] = ['light', 'dark', 'system']

const theme = withPinia('ThemeToggle', useThemeStore)
const config = useConfig()
const configured = useConfigLabels('themeToggle', DEFAULT_LABELS)
const text = computed(() => mergeLabels<Record<string, string>>(configured.value, props.labels) as typeof DEFAULT_LABELS)

const mode = computed<ThemeMode>(() => props.modelValue ?? theme.mode)
const isDark = computed(() => (props.modelValue === undefined ? theme.isDark : mode.value === 'dark' || (mode.value === 'system' && theme.systemDark)))
const current = computed(() => MODES[mode.value] ?? MODES.system)
const nameOf = (m: ThemeMode) => text.value[m]
const currentName = computed(() => nameOf(ORDER.includes(mode.value) ? mode.value : 'system'))
// The name starts with the visible mode text (WCAG 2.5.3 label in name) and then states what the next press does.
const label = computed(() => {
  const nextName = nameOf(current.value.next)
  const values: Record<string, string> = { mode: currentName.value, next: nextName.toLocaleLowerCase(config.value.locale), nextName }
  return text.value.announce.replace(/\{(mode|next|nextName)\}/g, (_, key: string) => values[key])
})

function select(next: ThemeMode) {
  if (props.modelValue === undefined) theme.setMode(next)
  emit('update:modelValue', next)
}
const variant = computed<ThemeToggleVariant>(() => (THEME_TOGGLE_VARIANTS.includes(props.variant as ThemeToggleVariant) ? (props.variant as ThemeToggleVariant) : 'icon'))
const size = computed<ThemeToggleSize>(() => (THEME_TOGGLE_SIZES.includes(props.size as ThemeToggleSize) ? (props.size as ThemeToggleSize) : 'md'))
const asButton = computed(() => variant.value === 'button')
const BUTTON_SIZE = { sm: 'sm', md: 'md', lg: 'lg' } as const
const ICON_SIZE = { sm: 'icon-xs', md: 'icon', lg: 'icon-lg' } as const
const buttonSize = computed(() => (asButton.value ? BUTTON_SIZE[size.value] : ICON_SIZE[size.value]))

const switchName = computed(() => (props.label && props.label.trim() ? props.label : text.value.switchLabel))
const groupName = computed(() => (props.label && props.label.trim() ? props.label : text.value.groupLabel))

/** Roving tabindex: the selected mode is the tab stop. Arrow keys select and focus the neighbour, like any radio group. */
function onKeydown(e: KeyboardEvent, index: number) {
  if (hasModifier(e)) return
  const group = (e.currentTarget as HTMLElement).parentElement
  const rtl = !!group && getComputedStyle(group).direction === 'rtl'
  const forward = e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
  const backward = e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')
  const step = forward ? 1 : backward ? -1 : 0
  const jump = e.key === 'Home' ? 0 : e.key === 'End' ? ORDER.length - 1 : -1
  if (!step && jump < 0) return
  e.preventDefault()
  const next = jump >= 0 ? jump : (index + step + ORDER.length) % ORDER.length
  select(ORDER[next])
  group?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
}
</script>

<template>
  <button
    v-if="variant === 'switch'"
    data-slot="theme-toggle"
    data-variant="switch"
    type="button"
    role="switch"
    :data-mode="mode"
    :data-size="size"
    :aria-checked="isDark"
    :aria-label="switchName"
    :class="cn(themeSwitchVariants({ size }), props.class)"
    @click="select(isDark ? 'light' : 'dark')"
  >
    <span data-slot="theme-toggle-thumb" aria-hidden="true" :class="themeSwitchThumbVariants({ size, checked: isDark })">
      <Icon :icon="isDark ? faMoon : faSun" />
    </span>
  </button>

  <div
    v-else-if="variant === 'segmented'"
    data-slot="theme-toggle"
    data-variant="segmented"
    role="radiogroup"
    :data-mode="mode"
    :data-size="size"
    :aria-label="groupName"
    :class="cn(themeSegmentedVariants({ size }), props.class)"
  >
    <button
      v-for="(option, i) in ORDER"
      :key="option"
      type="button"
      role="radio"
      data-slot="theme-toggle-option"
      :data-mode-option="option"
      :aria-checked="mode === option"
      :aria-label="nameOf(option)"
      :title="nameOf(option)"
      :tabindex="mode === option || (!ORDER.includes(mode) && i === 0) ? 0 : -1"
      :class="cn(themeSegmentVariants({ size }), focusRing)"
      @click="select(option)"
      @keydown="onKeydown($event, i)"
    >
      <Icon :icon="MODES[option].icon" />
    </button>
  </div>

  <Button
    v-else
    data-slot="theme-toggle"
    :data-variant="variant"
    :data-mode="mode"
    :data-size="size"
    :variant="asButton ? 'outline' : 'ghost'"
    :size="buttonSize"
    :aria-label="label"
    :title="label"
    :class="cn(size === 'sm' && 'pointer-coarse:min-h-10 pointer-coarse:min-w-10', props.class)"
    @click="select(current.next)"
  >
    <Icon :icon="current.icon" />
    <span v-if="asButton" data-slot="theme-toggle-label">{{ currentName }}</span>
  </Button>
</template>
