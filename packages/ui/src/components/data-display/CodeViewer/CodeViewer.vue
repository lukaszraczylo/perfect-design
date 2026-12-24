<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, useAttrs, useId, useTemplateRef, watch } from 'vue'
import { requireOneOf, violation } from '../../../lib/contract'
import { cn } from '../../../lib/cn'
import { faChevronDown, faChevronRight } from '../../../lib/icons'
import { focusRing } from '../../../lib/styles'
import { fillTemplate, mergeLabels, pluralText } from '../../../lib/plural'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import Icon from '../../primitives/Icon/Icon.vue'
import CopyButton from '../_shared/CopyButton.vue'
import { useMountedCheck } from '../_shared/contract'
import { useWindowedList } from '../_shared/useWindowedList'
import { buildRows, computeFolds, type FoldRegion } from './fold'
import { normaliseStartLine, parseLineSpec } from './lineSpec'
import { normalizeLanguage, splitLines, tokenize as builtinTokenize, type CodeLanguage, type CodeTokenizer, type TokenLines } from './tokenize'
import type { CodeViewerBaseProps, CodeViewerExposed, CodeViewerFoldEvent, CodeViewerLabels } from './types'
import { CODE_VIEWER_SIZES, CODE_VIEWER_VARIANTS, codeViewerTokenVariants, codeViewerVariants, type CodeViewerSize } from './variants'

export interface CodeViewerProps extends CodeViewerBaseProps {
  /** The text to show. Line endings may be LF, CRLF or CR. */
  source?: string
  /** Tokenizer and folding rules. Unknown values render as `plain`, unless `tokenize` colours them. */
  language?: CodeLanguage | (string & {})
  /** Own tokenizer, for other languages. Return one token array per line, or nothing to use the built-in one. */
  tokenize?: CodeTokenizer
  /** Longer sources (in characters) show as plain text, without colours or folds. Default: no limit. */
  maxSourceLength?: number
}

const LANGUAGE_NAMES: Record<CodeLanguage, string> = { json: 'JSON', yaml: 'YAML', go: 'Go', toml: 'TOML', shell: 'Shell', plain: 'Plain text' }
/** Above this many visible rows each row opts into `content-visibility: auto` so the browser skips off-screen layout and paint. */
const LAZY_ROWS = 400
const WINDOW_AFTER = Infinity
/** First guess for a row; the real height is measured. */
const ROW_PX = 24

const DEFAULT_LABELS: CodeViewerLabels = {
  copy: 'Copy code',
  copied: 'Code copied',
  copyFailed: 'Copy failed',
  source: '{language} source',
  plainText: 'Plain text',
  highlighted: 'Highlighted line',
  fold: 'Fold lines {from} to {to}',
  hiddenLines: '… {count} lines',
  hiddenLinesOne: '… {count} line',
  unfold: '{count} lines hidden. Unfold lines {from} to {to}',
  unfoldOne: '{count} line hidden. Unfold lines {from} to {to}',
}

const props = withDefaults(defineProps<CodeViewerProps>(), {
  source: '',
  language: 'plain',
  tokenize: undefined,
  maxSourceLength: Infinity,
  lineNumbers: true,
  foldable: true,
  startLine: 1,
  wrap: false,
  copy: true,
  variant: 'bordered',
  size: 'md',
})
const emit = defineEmits<{
  /** The source was copied to the clipboard. */
  copy: [text: string]
  /** A region was folded or unfolded. Line numbers are the displayed ones. */
  fold: [event: CodeViewerFoldEvent]
}>()

// YamlViewer and GoViewer render this component and set their own `data-slot`; the checks report under their names.
const OWNERS: Record<string, string> = { 'yaml-viewer': 'YamlViewer', 'go-viewer': 'GoViewer' }
const attrs = useAttrs()
const instance = getCurrentInstance()
useMountedCheck(() => {
  const owner = OWNERS[String(attrs['data-slot'])] ?? 'CodeViewer'
  requireOneOf(owner, { filename: props.filename, label: props.label }, 'Several viewers on one page need distinct names for the code region, e.g. `filename="config.yaml"`.')
  // An empty string is valid content; a source that was never passed (or is not a string) is a mistake. The wrappers pass their own text.
  if (owner === 'CodeViewer' && typeof instance?.vnode.props?.source !== 'string') {
    violation(owner, 'requires-source', 'requires `source`, the text to show (an empty string is fine). Pass a string, for example `:source="text ?? \'\'"`.')
  }
})

const uid = useId()
const config = useConfig()
const configured = useConfigLabels('codeViewer', DEFAULT_LABELS, ['hiddenLines', 'unfold'])
const t = computed<Record<string, string>>(() => mergeLabels({ ...configured.value }, props.labels as Record<string, string> | undefined, ['hiddenLines', 'unfold']) as Record<string, string>)
// A language only `tokenize` knows is named as written.
const languageName = computed(() => {
  if (language.value !== 'plain') return LANGUAGE_NAMES[language.value]
  return props.tokenize && props.language && props.language !== 'plain' ? props.language : t.value.plainText
})
const root = useTemplateRef<HTMLElement>('root')

const text = computed(() => String(props.source ?? ''))
const language = computed(() => normalizeLanguage(props.language))
const lines = computed(() => splitLines(text.value))
const tooLong = computed(() => text.value.length > (typeof props.maxSourceLength === 'number' && props.maxSourceLength >= 0 ? props.maxSourceLength : Infinity))
// Lines of a custom tokenizer that do not match the source would lose or shift text, so they are dropped.
function customTokens(): TokenLines | undefined {
  try {
    const out = props.tokenize?.(text.value, String(props.language))
    return Array.isArray(out) && out.length === lines.value.length ? out : undefined
  } catch {
    return undefined
  }
}
const tokens = computed(() => (tooLong.value ? builtinTokenize(text.value, 'plain') : (customTokens() ?? builtinTokenize(text.value, language.value))))
const regions = computed<FoldRegion[]>(() => (props.foldable && !tooLong.value ? computeFolds(lines.value, tokens.value, language.value) : []))
const first = computed(() => normaliseStartLine(props.startLine))
const lastNumber = computed(() => first.value + lines.value.length - 1)
const highlighted = computed(() => (props.highlightLines === undefined || props.highlightLines === null ? new Set<number>() : parseLineSpec(props.highlightLines, first.value, lastNumber.value)))
const gutterWidth = computed(() => `${String(lastNumber.value).length}ch`)
const variant = computed(() => (CODE_VIEWER_VARIANTS.includes(props.variant) ? props.variant : 'bordered'))
const size = computed<CodeViewerSize>(() => (CODE_VIEWER_SIZES.includes(props.size) ? props.size : 'md'))
const regionLabel = computed(() => props.label || props.filename || fillTemplate(t.value.source!, { language: languageName.value! }))
const showHeader = computed(() => !!props.filename || props.copy)

function initialCollapsed(list: FoldRegion[]): Set<number> {
  const out = new Set<number>()
  const depth = Number(props.defaultFoldDepth)
  if (props.defaultFoldDepth === undefined || props.defaultFoldDepth === null || Number.isNaN(depth)) return out
  const stack: FoldRegion[] = []
  for (const r of list) {
    while (stack.length && stack[stack.length - 1].end < r.start) stack.pop()
    if (stack.length >= Math.max(0, depth)) out.add(r.start)
    stack.push(r)
  }
  return out
}

const collapsed = ref<Set<number>>(new Set())
// The first line of each region, to tell a region that stayed from a new one at the same place.
let known = new Map<number, string>()
watch(
  regions,
  (list) => {
    const next = initialCollapsed(list)
    for (const { start } of list) {
      if (known.get(start) !== lines.value[start]) continue
      if (collapsed.value.has(start)) next.add(start)
      else next.delete(start)
    }
    known = new Map(list.map((r) => [r.start, lines.value[r.start]!]))
    collapsed.value = next
  },
  { immediate: true },
)

const rows = computed(() => buildRows(lines.value.length, regions.value, collapsed.value))
const number = (line: number) => first.value + line

/* ---- windowing: a very long source keeps the rows in view, and the focused row, in the DOM */
const scroller = useTemplateRef<HTMLElement>('scroller')
const focusedLine = ref(-1)
function onFocusin(event: FocusEvent) {
  const row = (event.target as Element).closest?.('[data-slot="code-viewer-line"]')
  focusedLine.value = row ? Number(row.getAttribute('data-line')) - first.value : -1
}
const win = useWindowedList({
  count: () => rows.value.length,
  windowAfter: () => props.windowAfter ?? WINDOW_AFTER,
  estimate: () => ROW_PX,
  keep: () => (windowed.value ? rows.value.findIndex((r) => r.line === focusedLine.value) : -1),
  scroller: () => scroller.value,
  data: () => [rows.value, props.wrap, props.size],
})
const { windowed, onScroll } = win
const lazy = computed(() => !windowed.value && rows.value.length > LAZY_ROWS)
// Spacing lives on the rows next to the gaps, so the code element holds lines only.
const visible = computed(
  () =>
    win.rows.value?.map(({ index, before, after }) => ({
      row: rows.value[index]!,
      index,
      space: { marginTop: before ? `${before}px` : undefined, marginBottom: after ? `${after}px` : undefined },
    })) ?? rows.value.map((row, index) => ({ row, index, space: undefined })),
)
// Keeps the sideways scroll width steady while rows come and go.
const widest = computed(() => (windowed.value && !props.wrap ? `calc(${lines.value.reduce((n, line) => Math.max(n, line.length), 0)}ch + ${gutterWidth.value} + 5rem)` : undefined))
function setCollapsed(start: number, value: boolean) {
  const region = regions.value.find((r) => r.start === start)
  if (!region || collapsed.value.has(start) === value) return
  const next = new Set(collapsed.value)
  if (value) next.add(start)
  else next.delete(start)
  collapsed.value = next
  emit('fold', { start: number(region.start), end: number(region.end), collapsed: value })
}
function toggle(start: number, refocus = false) {
  setCollapsed(start, !collapsed.value.has(start))
  if (refocus) void nextTick(() => root.value?.querySelector<HTMLElement>(`[data-slot="code-viewer-fold"][data-fold="${start}"]`)?.focus())
}
function expandAll() {
  collapsed.value = new Set()
}
function collapseAll() {
  collapsed.value = new Set(regions.value.map((r) => r.start))
}
const exposed: CodeViewerExposed = { expandAll, collapseAll }
defineExpose(exposed)

const foldName = (r: FoldRegion) => fillTemplate(t.value.fold!, { from: String(number(r.start)), to: String(number(r.end)) })
const hiddenCount = (r: FoldRegion) => r.end - r.start
const placeholderText = (r: FoldRegion) => pluralText(t.value, 'hiddenLines', hiddenCount(r), config.value.locale)
const placeholderName = (r: FoldRegion) => pluralText(t.value, 'unfold', hiddenCount(r), config.value.locale, { from: String(number(r.start)), to: String(number(r.end)) })

const classes = computed(() => cn(codeViewerVariants({ variant: variant.value, size: size.value }), props.class))
</script>

<template>
  <div ref="root" data-slot="code-viewer" :data-language="language" :data-variant="variant" :data-size="size === 'md' ? undefined : size" :class="classes">
    <div v-if="showHeader" data-slot="code-viewer-header" :class="cn('flex min-h-8 shrink-0 items-center justify-between gap-2 border-b bg-muted py-1 ps-3 pe-1.5 text-xs text-muted-foreground', variant === 'plain' && 'rounded-t-md')">
      <span data-slot="code-viewer-title" class="min-w-0 truncate font-mono">{{ filename || languageName }}</span>
      <CopyButton v-if="copy" :text="text" :label="t.copy" :copied-label="t.copied" :failed-label="t.copyFailed" class="ms-auto shrink-0" @copy="(t) => emit('copy', t)" />
    </div>
    <div
      ref="scroller"
      data-slot="code-viewer-scroll"
      role="region"
      tabindex="0"
      :aria-label="regionLabel"
      :style="maxHeight ? { maxHeight } : undefined"
      :class="cn('min-h-0 min-w-0 flex-1 overflow-auto focus-visible:ring-inset focus-visible:-outline-offset-2', windowed && !maxHeight && 'max-h-screen', focusRing)"
      @scroll.passive="onScroll"
      @focusin="onFocusin"
    >
      <div :id="`${uid}-code`" data-slot="code-viewer-code" :style="widest ? { minWidth: widest } : undefined" :class="cn('py-2 font-mono', size === 'lg' ? 'leading-7' : 'leading-6', '[tab-size:4]', wrap ? 'w-full' : 'w-max min-w-full')">
        <div
          v-for="{ row, index, space } in visible"
          :key="row.line"
          data-slot="code-viewer-line"
          :data-index="windowed ? index : undefined"
          :style="space"
          :data-line="number(row.line)"
          :data-highlighted="highlighted.has(number(row.line)) ? '' : undefined"
          :data-folded="row.folded ? '' : undefined"
          :class="
            cn(
              'flex items-start border-s-4 border-transparent',
              row.region && 'pointer-coarse:min-h-11',
              highlighted.has(number(row.line)) && 'border-primary bg-primary/10',
              lazy && '[contain-intrinsic-size:auto_1.5rem] [content-visibility:auto]',
            )
          "
        >
          <span data-slot="code-viewer-gutter" class="flex shrink-0 select-none items-start">
            <span v-if="highlighted.has(number(row.line))" class="sr-only select-none">{{ t.highlighted }}</span>
            <span v-if="foldable" data-slot="code-viewer-fold-cell" class="flex size-6 shrink-0 items-center justify-center pointer-coarse:size-11">
              <button
                v-if="row.region"
                type="button"
                data-slot="code-viewer-fold"
                :data-fold="row.line"
                :aria-expanded="row.folded ? 'false' : 'true'"
                :aria-controls="`${uid}-code`"
                :aria-label="foldName(row.region)"
                :class="cn('inline-flex size-6 items-center justify-center rounded-sm border border-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground pointer-coarse:size-11', focusRing)"
                @click="toggle(row.line)"
              >
                <Icon :icon="row.folded ? faChevronRight : faChevronDown" size="xs" />
              </button>
            </span>
            <span v-if="lineNumbers" data-slot="code-viewer-line-number" aria-hidden="true" class="select-none pe-3 text-end tabular-nums text-muted-foreground" :style="{ minWidth: gutterWidth }">{{ number(row.line) }}</span>
          </span>
          <span data-slot="code-viewer-text" :class="cn('min-w-0 flex-1 ps-1', wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre')"
            ><template v-for="(tok, i) in tokens[row.line]" :key="i"><span v-if="tok.type !== 'plain'" data-slot="code-viewer-token" :data-type="tok.type" :class="codeViewerTokenVariants({ type: tok.type })">{{ tok.text }}</span><template v-else>{{ tok.text }}</template></template
            ><button
              v-if="row.folded && row.region"
              type="button"
              data-slot="code-viewer-placeholder"
              :aria-expanded="'false'"
              :aria-controls="`${uid}-code`"
              :aria-label="placeholderName(row.region)"
              :class="cn('ms-2 inline-flex min-h-6 items-center rounded-sm border px-1.5 align-top text-xs leading-none text-muted-foreground hover:bg-accent hover:text-accent-foreground pointer-coarse:min-h-11', focusRing)"
              @click="toggle(row.line, true)"
            >{{ placeholderText(row.region) }}</button></span
          >
        </div>
      </div>
    </div>
  </div>
</template>
