import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { buildPatchModel, parseUnifiedDiff } from './diff'
import DiffViewer from './DiffViewer.vue'

const patch = `From abc Mon Sep 17 00:00:00 2001
Subject: [PATCH] sample

diff --git a/old.txt b/new.txt
similarity index 100%
rename from old.txt
rename to new.txt
diff --git a/run.sh b/run.sh
old mode 100644
new mode 100755
diff --git a/logo.png b/logo.png
index 1..2 100644
Binary files a/logo.png and b/logo.png differ
diff --git a/c b/c
--- a/c
+++ b/c
@@ -1 +1 @@
-one
+two
-- 
2.43.0
`

describe('patch files', () => {
  it('does not count the format-patch signature as a removed line', () => {
    const model = buildPatchModel(parseUnifiedDiff(patch))
    expect([model.added, model.removed]).toEqual([1, 1])
  })

  it('keeps rename, mode and binary files', () => {
    expect(parseUnifiedDiff(patch).map((f) => f.name)).toEqual(['new.txt', 'run.sh', 'logo.png', 'c'])
    const text = mount(DiffViewer, { props: { patch, label: 'Sample changes' } }).text()
    expect(text).toContain('Renamed from old.txt')
    expect(text).toContain('Mode changed from 100644 to 100755')
    expect(text).toContain('Binary file differs')
  })

  it('shows the files of a patch that has no hunks at all', () => {
    const w = mount(DiffViewer, { props: { patch: patch.slice(0, patch.indexOf('diff --git a/c b/c')), label: 'Sample changes' } })
    expect(w.find('[data-slot="diff-viewer-empty"]').exists()).toBe(false)
    expect(w.findAll('[data-slot="diff-viewer-file"]')).toHaveLength(3)
  })
})
