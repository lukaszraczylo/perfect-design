<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { cn } from '../../../lib/cn'
import { hasModifier } from '../../../lib/direction'
import { mergeLabels } from '../../../lib/plural'
import { requireText, violation } from '../../../lib/contract'
import { focusRing } from '../../../lib/styles'
import type { BaseProps } from '../../../lib/types'
import { THEME_SURFACES, useThemeStore, type ThemeSurface } from '../../../stores/theme'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { withPinia } from '../contract'

const DEFAULT_LABELS = {
  label: 'Surface',
  solid: 'Solid',
  glass: 'Glass',
}

export interface SurfacePickerProps extends BaseProps {
  /** Surfaces to offer, in order. Unknown names are ignored. Defaults to every surface. */
  surfaces?: readonly ThemeSurface[]
  /** Accessible name of the radiogroup. */
  label?: string
  /** Selected surface for `v-model`. When set, the picker leaves the theme store alone. */
  modelValue?: ThemeSurface
  /** Replacements for the built-in text: the group name and the option names. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const props = withDefaults(defineProps<SurfacePickerProps>(), { surfaces: () => THEME_SURFACES, label: undefined, modelValue: undefined, labels: undefined })


const emit = defineEmits<{ 'update:modelValue': [value: ThemeSurface] }>()

const configured = useConfigLabels('surfacePicker', DEFAULT_LABELS)
const text = computed<Record<string, string>>(() => mergeLabels<Record<string, string>>(configured.value, props.labels))
const groupName = computed(() => props.label ?? text.value.label)
const nameOf = (s: string) => text.value[s] ?? s.charAt(0).toUpperCase() + s.slice(1)

const theme = withPinia('SurfacePicker', useThemeStore)
const options = computed<ThemeSurface[]>(() => {
  const list: readonly string[] = Array.isArray(props.surfaces) ? props.surfaces : []
  return list.filter((s): s is ThemeSurface => (THEME_SURFACES as readonly string[]).includes(s))
})
const selected = computed<ThemeSurface>(() => props.modelValue ?? theme.surface)
function choose(value: ThemeSurface) {
  if (props.modelValue === undefined) theme.setSurface(value)
  emit('update:modelValue', value)
}
onMounted(() => {
  requireText('SurfacePicker', 'label', groupName.value, 'It names the radio group, for example "Surface".')
  if (!options.value.length) violation('SurfacePicker', 'requires-surfaces', `requires at least one known surface in \`surfaces\` (known: ${THEME_SURFACES.join(', ')}). Unknown names are ignored, so this renders an empty group.`)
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
  <div data-slot="surface-picker" role="radiogroup" :aria-label="groupName" :class="cn('flex flex-wrap items-center gap-1.5', props.class)">
    <button
      v-for="(surface, i) in options"
      :key="surface"
      type="button"
      role="radio"
      data-slot="surface-picker-option"
      :data-surface-option="surface"
      :aria-checked="selected === surface"
      :tabindex="tabStop === surface ? 0 : -1"
      :class="
        cn(
          'inline-flex min-h-8 cursor-pointer items-center rounded-md border px-3 text-sm font-medium pointer-coarse:min-h-11',
          selected === surface ? 'border-foreground bg-foreground text-background' : 'bg-background text-foreground hover:bg-accent',
          focusRing,
        )
      "
      @click="choose(surface)"
      @keydown="onKeydown($event, i)"
    >
      {{ nameOf(surface) }}
    </button>
  </div>
</template>
