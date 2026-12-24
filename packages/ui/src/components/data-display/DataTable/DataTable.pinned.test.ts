import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createSSRApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import DataTable from './DataTable.vue'
import { toCsv } from './csv'
import type { DataTableColumn } from './types'

const columns = [
  { key: 'name', header: 'Name', sortable: true, width: '8rem' },
  { key: 'plan', header: 'Plan', class: 'text-xs' },
]
const rows = [{ id: 1, name: 'Item A', plan: 'Sample plan' }]

afterEach(() => {
  document.body.innerHTML = ''
})

describe('DataTable without a pinned column', () => {
  it('keeps the server markup', async () => {
    const app = createSSRApp({ render: () => h(DataTable as any, { columns, rows, selectable: true, label: 'Sample' }, { expanded: () => 'more' }) })
    expect(await renderToString(app)).toMatchInlineSnapshot(`"<div data-slot="data-table" class="w-full space-y-3"><!--v-if--><div data-slot="table-container" tabindex="0" role="region" aria-label="Sample" class="relative w-full overflow-x-auto focus-visible:ring-inset focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"><table aria-label="Sample" data-slot="table" data-density="default" class="group/table w-full caption-bottom border-collapse text-sm"><!--[--><!--v-if--><thead data-slot="table-header" class="[&amp;_tr]:border-b"><!--[--><tr data-slot="table-row" class="border-b border-border transition-colors data-[state=selected]:bg-muted data-[state=selected]:text-foreground hover:bg-transparent"><!--[--><th data-slot="table-head" scope="col" class="h-10 px-3 align-middle text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start w-10"><!--[--><span class="sr-only">Details</span><!--]--></th><th data-slot="table-head" scope="col" class="h-10 px-3 align-middle text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start w-10"><!--[--><input type="checkbox" data-slot="data-table-select-all" aria-label="Select all rows" class="relative inline-grid size-5 shrink-0 cursor-pointer appearance-none place-content-center rounded border border-input bg-background align-middle checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary disabled:cursor-not-allowed disabled:opacity-50 after:hidden after:content-[&#39;&#39;] after:h-2.5 after:w-1.5 after:rotate-45 after:border-b-2 after:border-e-2 after:border-primary-foreground checked:after:block indeterminate:after:block indeterminate:after:h-0 indeterminate:after:w-2.5 indeterminate:after:rotate-0 indeterminate:after:border-e-0 focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"><!--]--></th><!--[--><th data-slot="table-head" scope="col" class="h-10 px-3 align-middle text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start" style="width:8rem;"><!--[--><button type="button" data-slot="sort-header-button" data-direction="none" class="-mx-2 inline-flex h-8 w-[calc(100%+var(--spacing)*4)] items-center gap-1.5 rounded-md px-2 text-sm font-medium whitespace-nowrap select-none transition-colors hover:bg-accent hover:text-accent-foreground justify-start text-muted-foreground focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"><!--[--><!--[-->Name<!--]--><!--]--><svg data-slot="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" class="inline-block shrink-0 fill-current size-3 opacity-50" aria-hidden="true" focusable="false"><!--[--><path d="M2.4 204.2c5 12 16.6 19.8 29.6 19.8l320 0c12.9 0 24.6-7.8 29.6-19.8s2.2-25.7-6.9-34.9l-160-160c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-9.2 9.2-11.9 22.9-6.9 34.9zm0 103.5c-5 12-2.2 25.7 6.9 34.9l160 160c12.5 12.5 32.8 12.5 45.3 0l160-160c9.2-9.2 11.9-22.9 6.9-34.9S364.9 288 352 288L32 288c-12.9 0-24.6 7.8-29.6 19.8z" class=""></path><!--]--></svg></button><!--]--></th><th data-slot="table-head" scope="col" class="h-10 px-3 align-middle font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start text-xs" style=""><!--[--><!--[-->Plan<!--]--><!--]--></th><!--]--><!--]--></tr><!--]--></thead><tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><!--[--><!--[--><!--[--><tr data-slot="data-table-row" class="border-b border-border transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted data-[state=selected]:text-foreground"><!--[--><td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start w-10"><!--[--><button type="button" data-slot="data-table-expand" aria-label="Details for row 1" aria-expanded="false" class="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground pointer-coarse:size-11 focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"><svg data-slot="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 512" class="inline-block shrink-0 fill-current size-3 rtl:rotate-180" aria-hidden="true" focusable="false"><!--[--><path d="M311.1 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L243.2 256 73.9 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z" class=""></path><!--]--></svg></button><!--]--></td><td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start w-10"><!--[--><input type="checkbox" data-slot="data-table-select-row" aria-label="Select row 1" class="relative inline-grid size-5 shrink-0 cursor-pointer appearance-none place-content-center rounded border border-input bg-background align-middle checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary disabled:cursor-not-allowed disabled:opacity-50 after:hidden after:content-[&#39;&#39;] after:h-2.5 after:w-1.5 after:rotate-45 after:border-b-2 after:border-e-2 after:border-primary-foreground checked:after:block indeterminate:after:block indeterminate:after:h-0 indeterminate:after:w-2.5 indeterminate:after:rotate-0 indeterminate:after:border-e-0 focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"><!--]--></td><td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start"><!--[--><!--[--><!--[-->Item A<!--]--><!--]--><!--]--></td><td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start text-xs"><!--[--><!--[--><!--[-->Sample plan<!--]--><!--]--><!--]--></td><!--]--></tr><!----><!--]--><!--]--><!--]--></tbody><!--v-if--><!--]--></table></div><!--v-if--><p data-slot="data-table-sort-status" role="status" class="sr-only"></p></div>"`)
  })

  it('keeps the markup and classes', () => {
    const w = mount(DataTable as any, { props: { columns, rows, selectable: true, striped: true, stickyHeader: true, label: 'Sample' }, slots: { expanded: () => 'more' } })
    expect(w.html()).toMatchInlineSnapshot(`
      "<div data-slot="data-table" class="w-full space-y-3">
        <!--v-if-->
        <div data-slot="table-container" tabindex="0" role="region" aria-label="Sample" class="relative w-full overflow-x-auto focus-visible:ring-inset focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40">
          <table aria-label="Sample" data-slot="table" data-density="default" data-sticky="" data-striped="" class="group/table w-full caption-bottom border-collapse text-sm">
            <!--v-if-->
            <thead data-slot="table-header" class="[&amp;_tr]:border-b">
              <tr data-slot="table-row" class="border-b border-border transition-colors data-[state=selected]:bg-muted data-[state=selected]:text-foreground in-[tbody]:even:bg-muted/30 in-[tbody]:even:hover:bg-muted/50 hover:bg-transparent">
                <th data-slot="table-head" scope="col" class="h-10 px-3 align-middle text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start w-10"><span class="sr-only">Details</span></th>
                <th data-slot="table-head" scope="col" class="h-10 px-3 align-middle text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start w-10"><input type="checkbox" data-slot="data-table-select-all" aria-label="Select all rows" class="relative inline-grid size-5 shrink-0 cursor-pointer appearance-none place-content-center rounded border border-input bg-background align-middle checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary disabled:cursor-not-allowed disabled:opacity-50 after:hidden after:content-[''] after:h-2.5 after:w-1.5 after:rotate-45 after:border-b-2 after:border-e-2 after:border-primary-foreground checked:after:block indeterminate:after:block indeterminate:after:h-0 indeterminate:after:w-2.5 indeterminate:after:rotate-0 indeterminate:after:border-e-0 focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"></th>
                <th data-slot="table-head" scope="col" class="h-10 px-3 align-middle text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start" style="width: 8rem;"><button type="button" data-slot="sort-header-button" data-direction="none" class="-mx-2 inline-flex h-8 w-[calc(100%+var(--spacing)*4)] items-center gap-1.5 rounded-md px-2 text-sm font-medium whitespace-nowrap select-none transition-colors hover:bg-accent hover:text-accent-foreground justify-start text-muted-foreground focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40">Name<svg data-slot="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" class="inline-block shrink-0 fill-current size-3 opacity-50" aria-hidden="true" focusable="false">
                      <path d="M2.4 204.2c5 12 16.6 19.8 29.6 19.8l320 0c12.9 0 24.6-7.8 29.6-19.8s2.2-25.7-6.9-34.9l-160-160c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-9.2 9.2-11.9 22.9-6.9 34.9zm0 103.5c-5 12-2.2 25.7 6.9 34.9l160 160c12.5 12.5 32.8 12.5 45.3 0l160-160c9.2-9.2 11.9-22.9 6.9-34.9S364.9 288 352 288L32 288c-12.9 0-24.6 7.8-29.6 19.8z" class=""></path>
                    </svg></button></th>
                <th data-slot="table-head" scope="col" class="h-10 px-3 align-middle font-medium whitespace-nowrap text-muted-foreground group-data-[density=compact]/table:h-8 group-data-[density=compact]/table:px-2 group-data-[sticky]/table:sticky group-data-[sticky]/table:top-0 group-data-[sticky]/table:z-10 group-data-[sticky]/table:bg-(--pd-surface,var(--background)) text-start text-xs">Plan</th>
              </tr>
            </thead>
            <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
              <tr data-slot="data-table-row" class="border-b border-border transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted data-[state=selected]:text-foreground in-[tbody]:even:bg-muted/30 in-[tbody]:even:hover:bg-muted/50">
                <td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start w-10"><button type="button" data-slot="data-table-expand" aria-label="Details for row 1" aria-expanded="false" class="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground pointer-coarse:size-11 focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"><svg data-slot="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 512" class="inline-block shrink-0 fill-current size-3 rtl:rotate-180" aria-hidden="true" focusable="false">
                      <path d="M311.1 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L243.2 256 73.9 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z" class=""></path>
                    </svg></button></td>
                <td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start w-10"><input type="checkbox" data-slot="data-table-select-row" aria-label="Select row 1" class="relative inline-grid size-5 shrink-0 cursor-pointer appearance-none place-content-center rounded border border-input bg-background align-middle checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary disabled:cursor-not-allowed disabled:opacity-50 after:hidden after:content-[''] after:h-2.5 after:w-1.5 after:rotate-45 after:border-b-2 after:border-e-2 after:border-primary-foreground checked:after:block indeterminate:after:block indeterminate:after:h-0 indeterminate:after:w-2.5 indeterminate:after:rotate-0 indeterminate:after:border-e-0 focus-visible:outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"></td>
                <td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start">Item A</td>
                <td data-slot="table-cell" class="p-3 align-middle group-data-[density=compact]/table:p-2 text-start text-xs">Sample plan</td>
              </tr>
              <!---->
            </tbody>
            <!--v-if-->
          </table>
        </div>
        <!--v-if-->
        <p data-slot="data-table-sort-status" role="status" class="sr-only"></p>
      </div>"
    `)
  })
})

/** The `sticky` class itself, not the `group-data-[sticky]` variants every header cell carries. */
const STICKY = /[\s"]sticky[\s"]/

const pinned: DataTableColumn<Record<string, unknown>>[] = [
  { key: 'total', header: 'Total', pinned: 'end', sortable: true },
  { key: 'plan', header: 'Plan' },
  { key: 'name', header: 'Name', pinned: 'start', rowHeader: true },
]
const data = [
  { id: 1, name: 'Item A', plan: 'Sample plan', total: 2 },
  { id: 2, name: 'Item B', plan: 'Sample plan', total: 1 },
]

/** jsdom has no layout: give header cells and the scroll container widths, and capture observers. */
function layout(container = 1000, cell = 100) {
  const sizes = { container, cell }
  const observers: { cb: ResizeObserverCallback; targets: Set<Element>; disconnected: boolean }[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private rec
      constructor(cb: ResizeObserverCallback) {
        this.rec = { cb, targets: new Set<Element>(), disconnected: false }
        observers.push(this.rec)
      }
      observe(el: Element) {
        this.rec.targets.add(el)
        this.rec.disconnected = false
      }
      unobserve(el: Element) {
        this.rec.targets.delete(el)
      }
      disconnect() {
        this.rec.targets.clear()
        this.rec.disconnected = true
      }
    },
  )
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.tagName === 'TH' ? sizes.cell : 0
  })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return this.getAttribute('data-slot') === 'table-container' ? sizes.container : 0
  })
  return {
    sizes,
    observers,
    async resize() {
      for (const o of observers) if (!o.disconnected) o.cb([], {} as ResizeObserver)
      await nextTick()
    },
  }
}

const mnt = async (props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => {
  const w = mount(DataTable as any, { props: { columns: pinned, rows: data, label: 'Sample', ...props }, attachTo: document.body, ...extra }) as VueWrapper<any>
  await flushPromises()
  return w
}
const heads = (w: VueWrapper<any>) => w.findAll('thead th')
const cells = (w: VueWrapper<any>, row = 0) => w.findAll('[data-slot=data-table-row]')[row]!.findAll('th,td')
const sides = (list: ReturnType<typeof heads>) => list.map((c) => c.attributes('data-pinned') ?? '-')
const style = (c: { element: Element }) => (c.element as HTMLElement).style
const container = (w: VueWrapper<any>) => w.find('[data-slot=table-container]').element as HTMLElement

describe('DataTable pinned columns', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('moves pinned-start columns first and pinned-end columns last', async () => {
    const w = await mnt()
    expect(heads(w).map((t) => t.text())).toEqual(['Name', 'Plan', 'Total'])
    expect(cells(w).map((c) => c.text())).toEqual(['Item A', 'Sample plan', '2'])
  })

  it('sticks nothing without layout (server, jsdom)', async () => {
    const w = await mnt()
    expect(w.html()).not.toContain('data-pinned')
    expect(w.html()).not.toMatch(STICKY)
    expect(container(w).getAttribute('style')).toBeNull()
  })

  it('offsets measured cells and pins the helper columns with the start group', async () => {
    layout()
    const w = await mnt({ selectable: true }, { slots: { expanded: () => 'more' } })
    expect(sides(heads(w))).toEqual(['start', 'start', 'start', '-', 'end'])
    expect(sides(cells(w))).toEqual(['start', 'start', 'start', '-', 'end'])
    expect(heads(w).map((c) => style(c).insetInlineStart)).toEqual(['0px', '100px', '200px', '', ''])
    expect(style(cells(w)[2]!).insetInlineStart).toBe('200px')
    expect(style(cells(w)[4]!).insetInlineEnd).toBe('0px')
    expect(cells(w)[0]!.classes()).toContain('sticky')
    expect(cells(w)[0]!.classes()).toContain('bg-(--pd-surface,var(--background))')
    expect(cells(w)[3]!.classes()).not.toContain('sticky')
    expect(container(w).style.scrollPaddingInlineStart).toBe('300px')
    expect(container(w).style.scrollPaddingInlineEnd).toBe('100px')
  })

  it('draws one edge per group, on the side that meets the scrolling columns', async () => {
    layout()
    const w = await mnt({ selectable: true })
    expect(cells(w).map((c) => c.classes().filter((k) => k === 'after:border-e' || k === 'after:border-s'))).toEqual([[], ['after:border-e'], [], ['after:border-s']])
  })

  it('leaves the helper columns free when only end columns are pinned', async () => {
    layout()
    const w = await mnt({ selectable: true, columns: [pinned[0], pinned[1]] })
    expect(sides(heads(w))).toEqual(['-', '-', 'end'])
  })

  it('keeps width styles next to the offset', async () => {
    layout()
    const w = await mnt({ columns: [{ key: 'name', header: 'Name', pinned: 'start', width: '8rem' }, pinned[1]] })
    expect(style(heads(w)[0]!).width).toBe('8rem')
    expect(style(heads(w)[0]!).insetInlineStart).toBe('0px')
  })

  it('tints pinned cells for stripe, hover, selection and the active row', async () => {
    layout()
    const w = await mnt({ striped: true, selectable: true })
    const name = cells(w)[1]!.attributes('class')!
    expect(name).toContain('[tr:nth-child(even):not([data-state=selected])>&]:before:bg-muted/30')
    expect(name).toContain('[tbody>tr:hover:not([data-state=selected])>&]:before:bg-muted/50')
    expect(name).toContain('[tr[data-state=selected]>&]:before:bg-muted')
    expect(name).toContain('[tr[data-active]>&]:after:border-y-primary')
    const plain = await mnt()
    expect(cells(plain)[0]!.attributes('class')).not.toContain('nth-child')
  })

  it('stacks pinned headers above the sticky header row and keeps the filled band', async () => {
    layout()
    const w = await mnt({ stickyHeader: true, variant: 'filled' })
    expect(heads(w)[0]!.classes()).toContain('group-data-[sticky]/table:z-20')
    expect(heads(w)[0]!.classes()).toContain('bg-muted')
    expect(heads(w)[0]!.classes()).not.toContain('bg-(--pd-surface,var(--background))')
  })

  it('pins skeleton rows', async () => {
    layout()
    const w = await mnt({ loading: true, rows: [] })
    expect(w.find('[data-slot=data-table-skeleton-row] th, [data-slot=data-table-skeleton-row] td').attributes('data-pinned')).toBe('start')
  })

  it.each([
    ['ltr', 'under the start group', { left: 50, right: 90 }, -54],
    ['ltr', 'under the end group', { left: 880, right: 960 }, 64],
    ['ltr', 'in the clear', { left: 300, right: 340 }, 0],
    ['ltr', 'wider than the gap, as a whole row is', { left: 0, right: 1200 }, 0],
    ['rtl', 'under the start group, on the right', { left: 910, right: 960 }, 64],
    ['rtl', 'under the end group, on the left', { left: 50, right: 90 }, -54],
  ])('scrolls a keyboard-focused control out from under a pinned column (%s, %s)', async (dir, _where, rect, delta) => {
    layout()
    const w = await mnt({ selectable: false }, { slots: { 'cell-plan': () => h('button', 'Open') } })
    const box = container(w)
    box.style.direction = dir
    const button = w.find('tbody button').element as HTMLElement
    vi.spyOn(button, 'matches').mockImplementation((s) => s === ':focus-visible')
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ ...rect, width: rect.right - rect.left } as DOMRect)
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 1000 } as DOMRect)
    let scrolled = 0
    Object.defineProperty(box, 'scrollLeft', { configurable: true, get: () => scrolled, set: (v: number) => (scrolled = v) })
    button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(scrolled).toBe(delta)
  })

  it('does not scroll for pointer focus', async () => {
    layout()
    const w = await mnt({}, { slots: { 'cell-plan': () => h('button', 'Open') } })
    const button = w.find('tbody button').element as HTMLElement
    vi.spyOn(button, 'matches').mockReturnValue(false)
    const spy = vi.spyOn(button, 'getBoundingClientRect')
    button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(spy).not.toHaveBeenCalled()
  })

  it('unpins when the pinned columns pass half of the container, and pins again', async () => {
    const env = layout(399)
    const w = await mnt()
    expect(w.html()).not.toContain('data-pinned')
    expect(container(w).style.scrollPaddingInlineStart).toBe('')
    expect(heads(w).map((t) => t.text())).toEqual(['Name', 'Plan', 'Total'])
    env.sizes.container = 400
    await env.resize()
    expect(sides(heads(w))).toEqual(['start', '-', 'end'])
    env.sizes.container = 320
    await env.resize()
    expect(w.html()).not.toContain('data-pinned')
    expect(container(w).style.scrollPaddingInlineStart).toBe('')
  })

  it('has no effect on the cards layout', async () => {
    layout()
    const w = await mnt({ layout: 'cards' })
    expect(heads(w).map((t) => t.text())).toEqual(['Total', 'Plan', 'Name'])
    expect(w.html()).not.toContain('data-pinned')
  })

  it('follows hidden columns and columns pinned later', async () => {
    layout()
    const w = await mnt({ hidden: ['name'] })
    expect(sides(heads(w))).toEqual(['-', 'end'])
    await w.setProps({ hidden: [] })
    await flushPromises()
    expect(sides(heads(w))).toEqual(['start', '-', 'end'])
    await w.setProps({ columns: pinned.map((c) => ({ ...c, pinned: undefined })) })
    await flushPromises()
    expect(w.html()).not.toContain('data-pinned')
    expect(container(w).style.scrollPaddingInlineStart).toBe('')
  })

  it('keeps sort, selection and server mode working', async () => {
    layout()
    const w = await mnt({ selectable: true, manualSort: true, manualPagination: true, totalRows: 40, pageSize: 2 })
    await heads(w)[3]!.find('button').trigger('click')
    expect(w.emitted('update:sort')!.at(-1)).toEqual([{ key: 'total', direction: 'asc' }])
    await cells(w)[0]!.find('input').setValue(true)
    expect(w.emitted('update:selected')!.at(-1)).toEqual([[1]])
    expect(cells(w)[0]!.attributes('data-pinned')).toBe('start')
  })

  it('uses logical offsets in right-to-left', async () => {
    layout()
    document.body.dir = 'rtl'
    const w = await mnt()
    expect(style(heads(w)[0]!).insetInlineStart).toBe('0px')
    expect(style(heads(w)[0]!).left).toBe('')
    document.body.dir = ''
  })

  it('ignores an unknown pinned value', async () => {
    layout()
    const w = await mnt({ columns: [pinned[1], { key: 'name', header: 'Name', pinned: 'left' as never }] })
    expect(heads(w).map((t) => t.text())).toEqual(['Plan', 'Name'])
    expect(w.html()).not.toContain('data-pinned')
  })

  it('disconnects the observer on unmount', async () => {
    const env = layout()
    const w = await mnt()
    expect(env.observers.some((o) => o.targets.size > 0)).toBe(true)
    w.unmount()
    expect(env.observers.every((o) => o.targets.size === 0)).toBe(true)
  })

  it('creates no observer without a pinned column', async () => {
    const env = layout()
    await mnt({ columns: [{ key: 'name', header: 'Name' }] })
    expect(env.observers).toHaveLength(0)
  })

  it('renders on the server in pinned order without offsets', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(DataTable as any, { columns: pinned, rows: data, label: 'Sample' }) }))
    expect(html.indexOf('>Name<')).toBeLessThan(html.indexOf('>Plan<'))
    expect(html).not.toContain('data-pinned')
    expect(html).not.toMatch(STICKY)
  })

  it('exports CSV in the shown order', () => {
    expect(toCsv(pinned, data).split('\r\n')[0]).toBe('Name,Plan,Total')
    expect(toCsv(pinned, data).split('\r\n')[1]).toBe('Item A,Sample plan,2')
  })
})
