<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { mergeLabels } from '../../../lib/plural'
import type { BaseProps } from '../../../lib/types'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import AccentPicker from '../AccentPicker/AccentPicker.vue'
import CodeThemePicker from '../CodeThemePicker/CodeThemePicker.vue'
import CornerPicker from '../CornerPicker/CornerPicker.vue'
import FontPicker from '../FontPicker/FontPicker.vue'
import PalettePicker from '../PalettePicker/PalettePicker.vue'
import StylePicker from '../StylePicker/StylePicker.vue'
import SurfacePicker from '../SurfacePicker/SurfacePicker.vue'
import ThemeToggle from '../ThemeToggle/ThemeToggle.vue'
import { THEME_SETTINGS_AXES, type ThemeSettingsAxis } from './axes'

const DEFAULT_LABELS = {
  label: 'Theme settings',
  mode: 'Colour mode',
  accent: 'Accent colour',
  palette: 'Palette',
  style: 'Style',
  font: 'Font',
  corner: 'Corner shape',
  surface: 'Surface',
  codeTheme: 'Code theme',
}

export interface ThemeSettingsProps extends BaseProps {
  /** Settings to offer, in order. Unknown names and repeats are ignored. Defaults to every axis. */
  axes?: readonly ThemeSettingsAxis[]
  /** Replacements for the built-in text: the panel name (`label`) and the name of each axis. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const props = withDefaults(defineProps<ThemeSettingsProps>(), { axes: () => THEME_SETTINGS_AXES, labels: undefined })

const configured = useConfigLabels('themeSettings', DEFAULT_LABELS)
const text = computed(() => mergeLabels(configured.value, props.labels))
const shown = computed<ThemeSettingsAxis[]>(() => {
  const list: readonly string[] = Array.isArray(props.axes) ? props.axes : []
  return [...new Set(list.filter((a): a is ThemeSettingsAxis => (THEME_SETTINGS_AXES as readonly string[]).includes(a)))]
})
const PICKERS = {
  accent: AccentPicker,
  palette: PalettePicker,
  style: StylePicker,
  font: FontPicker,
  corner: CornerPicker,
  surface: SurfacePicker,
  codeTheme: CodeThemePicker,
} as const

onMounted(async () => {
  if (!shown.value.length) violation('ThemeSettings', 'requires-axes', `requires at least one known axis in \`axes\` (known: ${THEME_SETTINGS_AXES.join(', ')}). Unknown names are ignored, so this renders an empty panel.`)
})
</script>

<template>
  <div data-slot="theme-settings" role="group" :aria-label="text.label" :class="cn('flex flex-col gap-4', props.class)">
    <div v-for="axis in shown" :key="axis" data-slot="theme-settings-axis" :data-axis="axis" class="flex flex-col items-start gap-1.5">
      <!-- The radiogroup carries the same name, so the visible one is not read twice. -->
      <span data-slot="theme-settings-name" aria-hidden="true" class="text-sm font-medium">{{ text[axis] }}</span>
      <ThemeToggle v-if="axis === 'mode'" variant="segmented" :label="text.mode" />
      <component :is="PICKERS[axis]" v-else :label="text[axis]" />
    </div>
  </div>
</template>
