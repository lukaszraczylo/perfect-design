<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import { entries } from '@/lib/registry'
import { searchDocs, type SearchWords } from '@/lib/search'

const router = useRouter()
const query = ref('')
const focused = ref(false)
const active = ref(0)
// Two instances are mounted (header and mobile drawer), so ids must be per instance.
const listId = `${useId()}-results`
const optionId = (i: number) => `${listId}-${i}`
const open = computed(() => focused.value && results.value.length > 0)

const words = ref<SearchWords>()
const results = computed(() => searchDocs(query.value, entries, words.value))

async function onFocus() {
  focused.value = true
  words.value ??= (await import('@/generated/search.json')).default
}

function onBlur() {
  setTimeout(() => (focused.value = false), 150)
}
function go(i = active.value) {
  const hit = results.value[i]
  if (!hit) return
  router.push(hit.to)
  query.value = ''
  active.value = 0
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(active.value + 1, results.value.length - 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(active.value - 1, 0) }
  else if (e.key === 'Enter') go()
  else if (e.key === 'Escape') query.value = ''
}
</script>

<template>
  <div class="relative w-full sm:w-64">
    <input
      v-model="query"
      type="search"
      role="combobox"
      aria-label="Search the documentation"
      aria-autocomplete="list"
      :aria-expanded="open"
      :aria-controls="open ? listId : undefined"
      :aria-activedescendant="open ? optionId(active) : undefined"
      placeholder="Search docs…"
      class="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
      @focus="onFocus"
      @blur="onBlur"
      @keydown="onKey"
      @input="active = 0"
    />
    <ul v-if="open" :id="listId" role="listbox" aria-label="Matching pages" class="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-md border bg-popover p-1 shadow-md">
      <li v-for="(r, i) in results" :id="optionId(i)" :key="r.hint + r.label" role="option" :aria-selected="i === active" class="flex w-full cursor-pointer flex-col rounded px-2 py-1.5 text-start text-sm hover:bg-accent" :class="i === active && 'bg-accent'" @mousedown.prevent="go(i)">
        <span class="font-medium">{{ r.label }}</span>
        <span class="truncate text-xs text-muted-foreground">{{ r.hint }}</span>
      </li>
    </ul>
    <p v-else-if="focused && query.trim() && !results.length" class="absolute inset-x-0 top-full z-50 mt-1 rounded-md border bg-popover p-3 text-sm text-muted-foreground shadow-md">Nothing matches “{{ query }}”.</p>
  </div>
</template>
