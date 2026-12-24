<script setup lang="ts">
import { Markdown } from '@ui/index'
import PageShell from '@/components/PageShell.vue'
import { RELEASES_URL } from '@/lib/version'
import changelog from '../../../CHANGELOG.md?raw'

// The page has its own title and link to the releases, so start at the first version.
const versions = changelog.slice(Math.max(0, changelog.indexOf('\n## ')))
</script>

<template>
  <PageShell title="Changelog" lead="What changed in each release. Read the upgrade notes before you move an app to a new version.">
    <p class="text-sm"><a :href="RELEASES_URL" class="text-primary underline underline-offset-4">Releases with their packages on GitHub</a></p>
    <Markdown :source="versions" class="max-w-3xl" heading-anchors />
  </PageShell>
</template>
