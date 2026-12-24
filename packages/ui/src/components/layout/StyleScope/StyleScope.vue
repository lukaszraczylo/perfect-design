<script setup lang="ts">
import { computed, useTemplateRef, onMounted } from 'vue'
import { ConfigProvider as RekaConfigProvider, injectConfigProviderContext, Primitive, useDirection, useLocale, type PrimitiveProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { THEME_STYLES, type ThemeStyle } from '../../../stores/theme'
import { usePortalContainer } from './usePortalContainer'

export interface StyleScopeProps extends BaseProps {
  /** Style pack to apply to everything inside: `quiet` (core), `workbench`, `tactile`, `editorial`, `raw`, `contrast` or `terminal`. */
  look: ThemeStyle
  as?: PrimitiveProps['as']
  /** Portal the overlays opened inside into a container that carries the look of this region (`data-style`, `data-theme`, `data-palette`, `data-font`, `data-corner`, `data-surface`, `data-code-theme`, `dark`). Needs reka-ui 2.10 or later. */
  portal?: boolean
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<StyleScopeProps>(), { as: 'div' })

const classes = computed(() => cn('bg-background text-foreground', props.class))
const known = computed(() => (THEME_STYLES as readonly string[]).includes(props.look))
// The template has two branches so that, without `portal`, the scope element stays the only root.
// The headless primitives read their portal target from reka-ui's provider, so everything else is passed through.
const outer = injectConfigProviderContext(null)
const dir = useDirection()
const locale = useLocale()
const root = useTemplateRef<InstanceType<typeof Primitive>>('root')
const container = usePortalContainer(
  () => props.portal,
  () => root.value?.$el as Node | undefined,
  () => outer?.teleportTo?.value,
)
onMounted(() => {
  if (!known.value) violation('StyleScope', 'requires-look', `requires \`look\` to be one of ${THEME_STYLES.join(', ')}, for example look="workbench".`)
})
</script>

<template>
  <RekaConfigProvider
    v-if="portal"
    :dir="dir"
    :locale="locale"
    :scroll-body="outer?.scrollBody?.value ?? true"
    :nonce="outer?.nonce?.value"
    :teleport-to="container"
    :use-id="outer?.useId"
  >
    <Primitive ref="root" v-bind="$attrs" data-slot="style-scope" :as="as" :data-style="known ? look : undefined" :class="classes">
      <slot />
    </Primitive>
  </RekaConfigProvider>
  <Primitive v-else v-bind="$attrs" data-slot="style-scope" :as="as" :data-style="known ? look : undefined" :class="classes">
    <slot />
  </Primitive>
</template>
