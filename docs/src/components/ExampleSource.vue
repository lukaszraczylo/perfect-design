<script setup lang="ts">
import { computed } from 'vue'
import type { ExampleDoc } from '@ui/docs-types'
import names from '@/generated/exports.json'
import { exampleSource } from '@/lib/example-source'
import CodeSnippet from './CodeSnippet.vue'

const props = defineProps<{ example: ExampleDoc }>()
const code = computed(() => exampleSource(props.example, names))
</script>

<template>
  <CodeSnippet :code="code" />
</template>
