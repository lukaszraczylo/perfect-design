/** Code samples shown in the guides. Kept in a .ts file so the SFC dependency scanner never parses `import` lines inside strings. */
// Built from parts so the SFC compiler / dependency scanner never sees a literal script tag inside a string.
const OPEN = '<'
export const SNIPPETS = {
  // GitHub is the primary channel: each tag publishes a GitHub Release with the packed tarball attached.
  install: `# <version> is the latest tag on https://github.com/lukaszraczylo/perfect-design/releases
pnpm add https://github.com/lukaszraczylo/perfect-design/releases/download/v<version>/perfect-design-ui-<version>.tgz
pnpm add pinia tailwindcss vue                  # peers the tarball does not bundle
pnpm add @fortawesome/free-solid-svg-icons      # optional: icon data you pass to <Icon>; no FontAwesome runtime needed`,
  installNpm: `pnpm add @perfect-design/ui                     # the same build, from the npm registry`,
  quickInstall: `pnpm add @perfect-design/ui pinia tailwindcss vue`,
  quickCss: `@import "tailwindcss";
@import "@perfect-design/ui/theme.css";
@source "../node_modules/@perfect-design/ui/dist";`,
  print: `@import "@perfect-design/ui/print.css"; /* after theme.css and the other theme files */`,
  resolver: `// vite.config.ts: import components from your templates, with unplugin-vue-components
import Components from 'unplugin-vue-components/vite'
import { PerfectDesignResolver } from '@perfect-design/ui/resolver'

export default defineConfig({
  plugins: [vue(), tailwindcss(), Components({ resolvers: [PerfectDesignResolver()] })],
})`,
  css: `/* src/style.css */
@import "tailwindcss";
@import "@perfect-design/ui/theme.css";
@import "@perfect-design/ui/themes/emerald.css"; /* optional accents */
@import "@perfect-design/ui/palettes.css";        /* optional whole-interface palettes: data-palette="graphite" */
@import "@perfect-design/ui/packs.css";           /* optional style packs: data-style="workbench" */
@import "@perfect-design/ui/code-themes.css";     /* optional editor colours for code: data-code-theme="midnight" */
@import "@perfect-design/ui/fonts.css";           /* optional font families: data-font="serif" */
@import "@perfect-design/ui/corners.css";         /* optional corner shape: data-corner="squircle" */
@import "@perfect-design/ui/surfaces.css";        /* optional glass for floating layers: data-surface="glass" */
@import "@perfect-design/ui/print.css";           /* optional print styles: light tokens, no overlays, no clipped tables */
@source "../node_modules/@perfect-design/ui/dist";  /* so Tailwind scans component classes */`,
  main: `import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { configureStrictMode, useThemeStore } from '@perfect-design/ui'
import App from './App.vue'
import './style.css'

// Missing required parts throw while you develop and only log for your users (see Required parts and strict mode).
configureStrictMode(import.meta.env.DEV ? 'throw' : 'warn')

const app = createApp(App)
app.use(createPinia())
useThemeStore().init()   // applies dark class + accent, persists choice
app.mount('#app')`,
  boot: `// Server render or a build step that writes index.html: apply the saved theme before first paint.
import { themeBootScript } from '@perfect-design/ui'

html = html.replace('</head>', \`${OPEN}script>\${themeBootScript}${OPEN}/script></head>\`)`,
  bootSpa: `// vite.config.ts of a single page app: the same script, inlined into index.html at build time.
import { themeBootScript } from '@perfect-design/ui'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

const themeBoot = (): Plugin => ({
  name: 'theme-boot',
  transformIndexHtml: () => [{ tag: 'script', children: themeBootScript, injectTo: 'head-prepend' }],
})

export default defineConfig({ plugins: [vue(), themeBoot()] })`,
  global: `// tsconfig.json: only for apps that register components globally with app.component()
{ "compilerOptions": { "types": ["@perfect-design/ui/global"] } }`,
  ssrServer: `// entry-server.ts: one app and one Pinia per request
import { createSSRApp } from 'vue'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import { createPinia } from 'pinia'
import { themeBootScript } from '@perfect-design/ui'
import App from './App.vue'

export async function render(template: string) {
  const app = createSSRApp(App)
  const pinia = createPinia()
  app.use(pinia)
  const context: SSRContext = {}
  const html = await renderToString(app, context)
  // Escape \`<\` so stored text cannot close the script element.
  const state = JSON.stringify(pinia.state.value).replace(/</g, '\\\\u003c')
  return template
    .replace('</head>', () => \`${OPEN}script>\${themeBootScript}${OPEN}/script></head>\`)
    // Teleported markup goes before the app root: after it, hydration reports a mismatch.
    .replace('<div id="app"></div>', () => \`\${context.teleports?.body ?? ''}<div id="app">\${html}</div>\`)
    .replace('</body>', () => \`${OPEN}script>window.__PINIA__=\${state}${OPEN}/script></body>\`)
}`,
  ssrClient: `// entry-client.ts
import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import { useThemeStore } from '@perfect-design/ui'
import App from './App.vue'
import './style.css'

const app = createSSRApp(App)
const pinia = createPinia()
const state = (window as { __PINIA__?: typeof pinia.state.value }).__PINIA__
if (state) pinia.state.value = state
app.use(pinia)
app.mount('#app')
useThemeStore().init() // after mount, so the first client render matches the server HTML`,
  ssrTheme: `// theme.ts: product defaults or an own storage key go to both sides.
import { createThemeBootScript, type ThemeInitOptions } from '@perfect-design/ui'

export const themeOptions: ThemeInitOptions = { defaults: { style: 'workbench' }, storageKey: 'sample-theme' }
export const bootScript = createThemeBootScript(themeOptions) // entry-server.ts, in place of themeBootScript

// entry-client.ts, after app.mount('#app'):
// useThemeStore().init(themeOptions)`,
  ssrLocale: `${OPEN}!-- The same locale and time zone on the server and in the browser give the same text. -->
${OPEN}ConfigProvider locale="en-GB" time-zone="Europe/London">
  ${OPEN}RouterView />
${OPEN}/ConfigProvider>`,
  locales: `${OPEN}script setup lang="ts">
import { ConfigProvider } from '@perfect-design/ui'
import de from '@perfect-design/ui/locales/de'
${OPEN}/script>

${OPEN}template>
  ${OPEN}!-- Later keys win, so an app can correct single texts. -->
  <ConfigProvider locale="de-DE" :labels="{ ...de, 'appShell.sidebar': 'Navigation' }">
    <RouterView />
  </ConfigProvider>
${OPEN}/template>`,
  navLink: `// main.ts: one adapter for NavLink, SidebarNav, DocsSidebar, BreadcrumbLink, Pagination and PageHeader.
import { NAV_LINK_KEY } from '@perfect-design/ui'
import { RouterLink } from 'vue-router'

app.provide(NAV_LINK_KEY, {
  as: RouterLink,
  isActive: (to) => router.resolve(to).path === router.currentRoute.value.path,
})`,
  embedded: `// An embedded widget: the theme goes on its own element, and <html> stays as the host page set it.
useThemeStore().init({ root: document.querySelector<HTMLElement>('#sample-widget'), storageKey: 'sample-widget-theme' })`,
  use: `${OPEN}script setup lang="ts">
import { Button, Card, CardHeader, CardTitle, CardContent, Input, Field } from '@perfect-design/ui'
${OPEN}/script>

${OPEN}template>
  <Card>
    <CardHeader><CardTitle>Sign in</CardTitle></CardHeader>
    <CardContent class="space-y-4">
      <Field label="Email"><Input type="email" /></Field>
      <Button class="w-full">Continue</Button>
    </CardContent>
  </Card>
</template>`,
  form: `${OPEN}script setup lang="ts">
import { Button, ErrorSummary, Field, Form, Input, useForm } from '@perfect-design/ui'

const form = useForm({
  initialValues: { email: '' },
  validate: (v) => ({ email: v.email.includes('@') ? '' : 'Enter an email address with an @' }),
})

async function save(values: { email: string }) {
  const reply = await saveProfile(values)
  if (reply.emailTaken) form.setErrors({ email: 'This email address is already in use' })
}
${OPEN}/script>

${OPEN}template>
  <Form :form="form" @submit="save" v-slot="{ submitting }">
    <ErrorSummary />
    <Field label="Email" v-bind="form.field('email')"><Input v-bind="form.control('email')" type="email" /></Field>
    <Button type="submit" :loading="submitting" focusable-while-loading>Save profile</Button>
  </Form>
</template>`,
  override: `<!-- 1. class always wins (tailwind-merge); use tokens, never raw colours -->
<Button class="rounded-full px-6">Pill</Button>

<!-- 2. reuse variants on any element: import { buttonVariants } from '@perfect-design/ui' -->
<a :class="buttonVariants({ variant: 'outline', size: 'sm' })" href="/docs">Docs</a>

<!-- 3. swap the element -->
<Button as-child><RouterLink to="/pricing">Pricing</RouterLink></Button>

<!-- 4. target parts from CSS -->
.my-app [data-slot="card-header"] { padding-block: 0.5rem }`,
  test: `import { mount } from '@vue/test-utils'
import { Button } from '@perfect-design/ui'

it('blocks clicks while loading', async () => {
  const w = mount(Button, { props: { loading: true } })
  await w.trigger('click')
  expect(w.emitted('click')).toBeUndefined()
})`,
  llmPrompt: `You are building UI with @perfect-design/ui (Vue 3, Tailwind 4, TypeScript).
Read /llms.txt first. Rules: import from '@perfect-design/ui'; use semantic tokens (bg-background, text-foreground,
bg-primary, border-border …) and never raw colours; one variant="default" Button per view; wrap form controls in <Field>;
override styling only with the class prop; icons are FontAwesome IconDefinitions passed to <Icon :icon="faX" />.`,
  themeDefaults: `// Product defaults apply where nothing is saved. An own storage key keeps apps on one origin apart.
import { createThemeBootScript, useThemeStore, type ThemeInitOptions } from '@perfect-design/ui'

export const themeOptions: ThemeInitOptions = { defaults: { mode: 'dark', accent: 'emerald' }, storageKey: 'sample-theme' }

useThemeStore().init(themeOptions) // main.ts; with server rendering, call it after app.mount()

// The first paint needs the same options, inlined in <head> instead of themeBootScript.
export const bootScript = createThemeBootScript(themeOptions)`,
  themeRegion: `${OPEN}section data-theme="emerald">...${OPEN}/section>
${OPEN}section data-theme="emerald" class="dark bg-background text-foreground">...${OPEN}/section>`,
  toasts: `import { useToastStore } from '@perfect-design/ui' // render ${OPEN}Toaster /> once

const toasts = useToastStore()

// One toast from loading to outcome. promise() returns the promise of the work.
toasts.promise(saveFile(), {
  loading: 'Saving the sample file',
  success: 'Sample file saved',
  error: (reason) => ({ title: 'Could not save the sample file', description: String(reason) }),
})

// The same by hand: change a toast in place. update() returns false when the toast is gone.
const id = toasts.push({ title: 'Uploading the sample file', duration: 0 })
toasts.update(id, { title: 'Sample file uploaded', variant: 'success', duration: 5000 })`,
}

export const CONTRACT_SNIPPETS = {
  missing: `<Dialog v-model:open="open">
  <DialogContent>
    <p>No title here.</p>   <!-- ContractError: DialogContent requires a DialogTitle -->
  </DialogContent>
</Dialog>`,
  fixed: `<Dialog v-model:open="open">
  <DialogContent>
    <VisuallyHidden as-child><DialogTitle>Edit profile</DialogTitle></VisuallyHidden>
    <p>Visible content.</p>
  </DialogContent>
</Dialog>`,
  mode: `import { configureStrictMode } from '@perfect-design/ui'

configureStrictMode('throw') // default: throw a ContractError
configureStrictMode('warn')  // console.error the message, do not throw
configureStrictMode('off')   // do nothing (unit tests that mount partial trees)`,
  handler: `import { ContractError } from '@perfect-design/ui'

app.config.errorHandler = (err, instance, info) => {
  if (err instanceof ContractError) report(err.component, err.rule, err.message)
  else throw err
}`,
  test: `import { beforeEach, afterEach } from 'vitest'
import { configureStrictMode } from '@perfect-design/ui'

// In your own component tests: assert that mistakes are caught.
beforeEach(() => configureStrictMode('throw'))
afterEach(() => configureStrictMode('off'))`,
}
