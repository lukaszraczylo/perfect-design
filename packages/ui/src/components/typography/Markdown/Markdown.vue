<script setup lang="ts">
import { computed, onMounted, useSlots, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { createStreamingParser, headingMap, type HeadingInfo } from './parse'
import { createContext, renderRoot, type BlockCache, type ResolvedOptions } from './render'
import { dedent, vnodesToText } from './source'
import type { MarkdownLabels, MarkdownProps } from './types'
import { MARKDOWN_SIZES, MARKDOWN_TONES, markdownVariants } from './variants'

export type { MarkdownProps } from './types'

const DEFAULT_LABELS: MarkdownLabels = {
  newTab: '(opens in a new tab)',
  sectionLink: 'Link to this section',
  copyCode: 'Copy code',
  codeCopied: 'Code copied',
  copyFailed: 'Copy failed',
  table: 'Table',
  task: 'Task',
  column: 'Column {n}',
  codeRegion: '{language} code',
  code: 'Code',
  plainText: 'Plain text',
  image: 'Image',
}

const props = withDefaults(defineProps<MarkdownProps>(), {
  source: undefined,
  headingOffset: 0,
  headingIds: true,
  headingAnchors: false,
  idPrefix: '',
  linkTarget: undefined,
  externalTarget: undefined,
  baseUrl: undefined,
  allowedProtocols: undefined,
  highlight: true,
  tokenize: undefined,
  codeFold: false,
  size: 'md',
  tone: 'default',
  inline: false,
  streaming: false,
  components: undefined,
  maxDepth: 32,
  maxLength: 1_000_000,
  images: 'load',
  maxPaddedCells: 10_000,
  labels: undefined,
})
const emit = defineEmits<{
  /** The heading outline (`{ level, text, id }[]`, levels after `headingOffset`) changed. Feed it to `TableOfContents`. */
  headings: [headings: HeadingInfo[]]
}>()
const slots = useSlots()

const text = computed(() => (typeof props.source === 'string' ? props.source : dedent(vnodesToText(slots.default?.()))))
const parse = createStreamingParser()
const ast = computed(() => parse(text.value, { maxDepth: props.maxDepth, maxLength: props.maxLength, maxPaddedCells: props.maxPaddedCells, streaming: props.streaming, inline: props.inline }))
const configured = useConfigLabels('markdown', DEFAULT_LABELS)
const labels = computed<MarkdownLabels>(() => ({ ...configured.value, ...props.labels }))
const codeLabels = computed(() => {
  const { copyCode, codeCopied, copyFailed, plainText } = labels.value
  return {
    ...(copyCode !== DEFAULT_LABELS.copyCode && { copy: copyCode }),
    ...(codeCopied !== DEFAULT_LABELS.codeCopied && { copied: codeCopied }),
    ...(copyFailed !== DEFAULT_LABELS.copyFailed && { copyFailed }),
    ...(plainText !== DEFAULT_LABELS.plainText && { plainText }),
  }
})
const size = computed(() => (MARKDOWN_SIZES.includes(props.size) ? props.size : 'md'))
const tone = computed(() => (MARKDOWN_TONES.includes(props.tone) ? props.tone : 'default'))
const nodes = computed(() => headingMap(ast.value, { headingOffset: props.headingOffset, idPrefix: props.idPrefix }))
const outline = computed(() => (props.inline ? [] : [...nodes.value.values()]))
const options = computed<ResolvedOptions>(() => ({
  headingOffset: props.headingOffset,
  headingIds: props.headingIds,
  headingAnchors: props.headingAnchors,
  idPrefix: props.idPrefix,
  linkTarget: props.linkTarget,
  externalTarget: props.externalTarget,
  baseUrl: props.baseUrl,
  allowedProtocols: props.allowedProtocols,
  highlight: props.highlight,
  tokenize: props.tokenize,
  codeFold: props.codeFold,
  size: size.value,
  components: props.components ?? {},
  images: props.images === 'link' || props.images === 'none' ? props.images : 'load',
  labels: labels.value,
  codeLabels: codeLabels.value,
}))

// Emitted after mount (not during setup) so a parent handler sees the rendered document, then on every real change.
const outlineKey = (list: HeadingInfo[]) => JSON.stringify(list)
onMounted(() => {
  emit('headings', outline.value)
  watch(outline, (next, prev) => {
    if (outlineKey(next) !== outlineKey(prev)) emit('headings', next)
  })
})

const blockCache: BlockCache = new WeakMap()
const Rendered = () => renderRoot(ast.value, createContext(nodes.value, options.value), props.inline, props.streaming && !props.inline ? blockCache : undefined)
const classes = computed(() => cn(markdownVariants({ size: size.value, tone: tone.value, inline: props.inline }), props.class))
</script>

<template>
  <component :is="inline ? 'span' : 'div'" data-slot="markdown" :data-size="size" :data-streaming="streaming ? '' : undefined" :aria-busy="streaming ? 'true' : undefined" :class="classes">
    <Rendered />
  </component>
</template>
