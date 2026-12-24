# Changelog

Releases and their packed tarballs are on [GitHub](https://github.com/lukaszraczylo/perfect-design/releases).

## 0.6.0 (2026-12-24)

### Upgrade notes

- TypeScript only: `LineChartProps['labels']` is now optional, and `x` in `ScatterChartProps['points']` can be a time. Code that reads these types can need a check.

### Added

- `useForm`, Form and ErrorSummary: values, validation, submit state and server errors, focus on the first problem after a failed submit, and a linked list of errors.
- TreeSelect: pick one or several nodes of a hierarchy, with search, a parent and child cascade, leaf-only mode and lazy children.
- DataTable `pinned` columns stay in place at the start or the end. They are released while they cover more than half of the table. `toCsv` writes them in the order shown.
- LineChart `times` and ScatterChart `xType="time"` draw a time axis with true distances, a `timeZone` and a `timeFormatter`. Without a zone the axis uses UTC.
- PromptInput `attachable` takes files by button, paste and drop. `sendFilesOnly` with `fileCount` sends files without text.
- FormActions `focusableWhileLoading`. It is on inside a Form.
- ConfigProvider labels for `errorSummary`, `promptInput`, `treeSelect` and the chart time texts.

### Fixed

- Link, BrandLink, Banner `actionHref` and PageHeader back links drop `javascript:`, `vbscript:` and `data:` URLs. A Link with `download` keeps `data:`.
- UptimeBar merges neighbours when its failures do not fit the width. Before, the newest failures were cut off.
- FileDropzone takes every file for `accept="*/*"`, and matches a type such as `text/plain` when the file adds a charset. Before, it refused both.
- Sticky table headers use the colour of the card or dialog around them. Your own panels can set `--pd-surface`.

## 0.5.0 (2026-12-24)

### Upgrade notes

Check these in each app.

Forms

- A required `Rating` at 0 and a required empty `TimeInput` now block a native form submit.
- Slider, Rating, ColorPicker, NumberInput, TagsInput, PinInput, Editable and DatePicker no longer move when you pass a fixed `modelValue` and do not update it. Use `v-model`.
- Required choice controls and a required PlanPicker block form submit when empty.
- A control clears when its bound model becomes `undefined`. Before, many controls kept the last choice. A selectable Card does the same.
- Disabled MultiSelect and Rating submit nothing.
- A form reset restores the value from setup, or the last value that the app set, such as loaded data. A value that you set right after `form.reset()` wins.
- NumberInput refuses `1,000`. Before, it read the value as 1. It localizes its text only with its own `locale` or `formatOptions`, and a `name` always submits the plain number.
- NativeSelect with a bound model shows nothing selected while the model is `undefined`. Without a bound model it shows and submits its first option. Give it a `placeholder` when people must choose.
- Field logs a warning when two controls share its id. A later version can raise it to an error.
- On touch screens TimeRangePicker uses the native time input, which ignores `hour12`.

Dates and numbers

- The DatePicker calendar uses the browser locale when no `locale` is set, as its trigger does. Before, the calendar was in English. Server rendering uses English and switches after hydration.
- DatePicker reads a value with a time of day in the ConfigProvider `timeZone`.
- BlogCard reads a date without a zone as UTC.
- Price and the TieredPricing and RateCard totals use the decimal digits of the currency.
- RelativeTime, FormattedNumber, BlogCard, StatCounter, StatGrid and the charts follow the ConfigProvider locale.

Markup and links

- The AppShell sidebar is a `div` with `role="complementary"`. Select it by `data-slot`.
- The AppHeader mobile sheet renders at the end of `body`.
- NavLink, BreadcrumbLink, NotificationList and marketing links drop unsafe link schemes. An object `to` on a plain anchor raises an error.
- Chat message headings have no ids.
- KpiTile shows the sign of a numeric delta and ignores `asChild`.
- An interactive ListItem holds a `button`, and Tab focus is on that button.
- The plain TypingIndicator has a `span` root.

Theme, feedback and packaging

- Style packs now show their shadows. Under a pack, `shadow-<colour>` and `shadow-md/50` do not recolour or fade them.
- `data-theme` works on any element. The theme choice syncs across tabs.
- `useThemeStore().init()` adopts a `dark` class on `<html>` only when it differs from the system preference.
- Tabs follow the direction of the page or of the ConfigProvider.
- In forced colours, controls show an outline only on focus.
- Toast countdowns pause on hover, on focus and in a hidden tab.
- Library warnings now appear in development builds of apps.
- DataGrid `rowKey` as a string has no autocomplete of field names.
- reka-ui 2.6 or newer is required.

### Added

- The MIT licence, and `@perfect-design/ui/global` types for apps that register components globally.
- Components: ButtonGroup (with split buttons), ConversationList, ChatReasoning, ChatTool, PromptAttachments, CommandLoading, DialogBody and SheetBody.
- Theme: `init()` takes `defaults` and `storageKey`, and `createThemeBootScript()` takes the same options. Pickers have `v-model`.
- Feedback: toast `update`, `promise`, `pause` and `resume`. AsyncBoundary `keepContent`. Alert, Banner and Callout `v-model:open`.
- Forms: server search, groups and creatable options in Combobox and MultiSelect. Month and year selects in Calendar. Locale and format options in NumberInput. `validate` and `save` in Editable.
- Data: DataTable server mode, CSV export, row expansion and hidden columns. DataGrid column widths. Lazy Tree children. ChatThread unread divider. BoardCard move menu.
- Charts and diagrams: `showTable`, `tableRows`, `maxPoints`, UptimeBar `maxSegments`, selectable NetworkGraph, zoomable MermaidDiagram.
- Content: Markdown image policy and size limits, JsonViewer value copy, LogViewer selection, CodeViewer row windowing (off by default).
- Navigation and layout: Pagination link mode, SidebarNav prefix match, PageHeader `backTo`, InstallTabs `storageKey`, AspectRatio `wrapperClass`.
- `labels` props and ConfigProvider keys for the built-in strings. `ConfigLabelKey` now lists every key.
- A server rendering guide, a setup section in `llms.txt` and `llms-full.txt`, and search over parts and guides.

### Fixed

- Type declarations work with `moduleResolution` `nodenext` and `node16`, with `skipLibCheck: false` and with `exactOptionalPropertyTypes`.
- The package works with Vue 3.5.0 and resolves without the `import` condition.
- Server rendering: toasts, notification times, Tour and Lightbox no longer cause hydration errors.
- Focus stays in place in dialogs, boards, pagers, breadcrumbs and dismissible notices. A toast click no longer closes the dialog under it.
- The `contrast` style pack keeps text readable in a dark region and uses a lighter red for errors in dark mode.
- Forced colours and right-to-left layouts keep selection, focus and order visible in many components.
- Phone screens: long content, tables, menus and steppers no longer scroll the page sideways.
- Large inputs no longer freeze the page in Markdown, Mermaid, Tree, DataTable, Leaderboard and the code viewers.
- Mermaid: one link stretches at most 20 ranks, tight link text (`A--yes-->B`) parses, and a Gantt duration outside the date range raises an error.
- Charts: values under 0.01 show significant digits (KpiTile too), repeated axis ticks gain precision, the DonutChart legend shows negative values and dense UptimeBar segments shrink.
- FlowCanvas undo and redo keep changes that the app made.

Known limit: UptimeBar without `maxSegments` still clips with more than about 320 down or degraded segments on a 320px screen.
