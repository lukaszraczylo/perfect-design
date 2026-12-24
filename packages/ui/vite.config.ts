import { globSync, readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// These files remove `window` or `document`, change `TZ`, or load Tailwind's compiler. A VM context allows none of that.
const PROCESS_TESTS = [
  'src/__tests__/{corners,css-validity,pack-cascade,ssr}.test.ts',
  'src/components/data-display/_diagram/palette.test.ts',
  'src/components/forms/Field/useShownLocale.test.ts',
  'src/components/marketing/CookieConsent/storage.test.ts',
  'src/components/marketing/Lightbox/Lightbox.ssr.test.ts',
  'src/lib/hotkeys.test.ts',
  // A worker thread ignores a change of TZ, so such a test would run in the zone of the machine.
  ...globSync('src/**/*.test.ts', { cwd: import.meta.dirname }).filter((file) => /process\.env\.TZ\s*=/.test(readFileSync(join(import.meta.dirname, file), 'utf8'))),
]
const MAX_WORKERS = 4

export default defineConfig(({ command }) => ({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  ...(command === 'build'
    ? {
        build: {
          lib: { entry: ['src/index.ts', 'src/resolver.ts', ...globSync('src/locales/*.ts', { exclude: ['src/locales/types.ts'] })], formats: ['es'] },
          outDir: 'dist',
          emptyOutDir: true,
          // One module per source file instead of a single 2 MB index.js: a consumer importing one
          // component pulls only that component and its imports. Mirrors the declaration layout.
          rollupOptions: {
            external: ['vue', 'pinia', 'reka-ui', 'tailwind-merge'],
            output: {
              preserveModules: true,
              preserveModulesRoot: 'src',
              entryFileNames: '[name].js',
              chunkFileNames: '[name].js',
              // The maps keep file and line mappings; embedding every source doubled the package.
              sourcemapExcludeSources: true,
            },
          },
          sourcemap: true,
        },
      }
    : {}),
  test: {
    environment: 'jsdom',
    globals: true,
    // The suite triggers thousands of *expected* dev warnings (hostile input, partial trees, jsdom
    // unimplemented APIs); vitest.setup.ts filters the known shapes at the console source. Disabling
    // vitest's per-test console buffering makes every warning route straight through that filter, so
    // a full run prints only warnings that are genuinely new and unexpected.
    disableConsoleIntercept: true,
    setupFiles: ['./vitest.setup.ts'],
    css: false,
    // Few workers on purpose: more of them only add memory and starve the rest of the machine.
    maxWorkers: Math.min(MAX_WORKERS, availableParallelism()),
    // A VM context leaks its modules, so a worker restarts at this size. Only read here, not in a project.
    vmMemoryLimit: '512MB',
    projects: [
      {
        extends: true,
        // One jsdom per worker instead of one per file; each file still gets its own context.
        test: { name: 'vm', pool: 'vmThreads', include: ['src/**/*.test.ts'], exclude: PROCESS_TESTS },
      },
      { extends: true, test: { name: 'process', pool: 'forks', include: PROCESS_TESTS } },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/**/*.test.ts', 'src/**/*.docs.ts', 'src/**/index.ts', 'src/**/*.d.ts', 'src/**/testing.ts'],
      reporter: ['text-summary', 'json-summary', 'html'],
      thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
    },
  },
}))
