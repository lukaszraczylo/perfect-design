# Component audit, 2026-12-24

Thirty audit seats read the library before v0.5.0, one topic or component family each. Fix tasks then confirmed each finding in the code.

The table gives the blocker and high findings of each seat with the commit that fixes them. The commits were matched by their subject and body; this report did not test each fix again. Medium and low findings went to the same fix tasks and are not listed.

| Seat | Covered | Serious findings and fix commit |
|---|---|---|
| 01 packaging | package, exports, licence | reka-ui range too wide `f9388bf`; no components under NodeNext `2488181`; no licence `8b7ff71` |
| 02 ssr | server rendering | none serious |
| 03 css | theme, packs, palettes, forced colours | pack shadows and contrast pack had no effect `821c0f3`; selected segment unreadable `87b63e0`; StatBar, UptimeBar, StatusDot vanish in forced colours `e2f3de1` `3f1a484` `4e7fc97` |
| 04 performance | large inputs | Tree siblings `f7a7978`; DataTable selection `2e5dafb`; LogViewer selection moves `d6065a5` |
| 05 security | links, Markdown | script link bypass `752b085`; two Markdown freezes `3279549` |
| 06 lib | stores, contracts | theme watcher stopped on unmount `073c380`; false missing-name error `e4e58ce` |
| 07 primitives | primitives | AspectRatio class target `c22b6b1`; ShowMore late content `a5e8c03` |
| 08 typography-layout | typography, layout | AppShell sidebar remount `253d020`; Markdown table growth `3279549`; unreadable text on primary Section `4a84f2f` |
| 09 forms-text | text fields | `1,000` read as 1 `5cc3056`; PinInput autofill `264f52e`; Editable overwrote server value `5b02a73` |
| 10 forms-choice | choice controls | hex field not typeable `71d2de4`; blank Combobox with async options and no server search `8cc7696`; form reset left the model stale `900d248` `7542f12` |
| 11 forms-date | date and time | focus lost on month change `002d45e`; labels not forwarded `a769c97` `53c3704`; mixed calendars `002d45e`; clamping on first digit `2d7bb2b`; no touch time entry `ee038a1` |
| 12 forms-structure | Field, PlanPicker, PromptInput | duplicate Field id and lost focus `bf6a1e9`; required controls did not block submit `b0a8db6` `bf6a1e9` |
| 13 feedback | toasts, async states | content got undefined data `03b9061`; toast click closed the dialog `c38a9a9`; hidden live regions and stale toast copy `30cd832` |
| 14 overlays | dialogs, menus, tour | Tour under dialogs and cut off on small screens `0dae8bc` |
| 15 navigation | headers, links | mobile sheet clipped or covered `89b06e6`; router link lost current state `e8d9bb2` |
| 16 theme-pickers | theme store, pickers | theme watcher `073c380`; palette beat the contrast pack `821c0f3` |
| 17 tables | DataGrid, DataTable, Tree | DataGrid rewrote data, moved the editor and took keys `9254545`; sticky row headers `26aef71`; page reset while loading `2e5dafb`; disabled leaves checked `f7a7978` |
| 18 charts | charts | newest UptimeBar segments clipped `3f1a484`; repeated axis labels `c1454c5` `dd120fa` |
| 19 diagrams | Mermaid, FlowCanvas | two Mermaid parse failures `d973c83`; undo removed outside changes `b8e5d6a` |
| 20 code | code and log viewers | LogViewer selection, level words and multi-line rows `d6065a5` |
| 21 data-other | boards, feeds | focus lost after a card move and no pointer alternative `ed67596` |
| 22 marketing-a | galleries, banners | unblurred image after paging `131ed0a`; invisible focus ring on primary band `2070d93`; cookie banner off screen `6c0ea72` |
| 23 marketing-b | reveal, pricing, marquee | tall section never shown and focusable clone `7be9954`; small rates rounded `f15609c` |
| 24 a11y | forced colours (2 blockers) | menu highlight `0aadd96`; selected segment `87b63e0`; option highlight `7eb4e53`; blank Heatmap `dd120fa`; UptimeBar `3f1a484`; pressed Chip `44a9bfd` |
| 25 i18n | translation, right to left | clipped SVG labels `dd120fa`; decimal parsing `5cc3056`; fixed English text `2e5dafb` `76678a3` `f91fefb` `3745c0e` |
| 26 types | published types | NodeNext and `exactOptionalPropertyTypes` `2488181` |
| 27 tests | CI and guard tests | no browser checks in CI, silent publish failure, weak release gate `84b559b` `816ea38` |
| 28 docs | site and LLM files | no licence `8b7ff71`; copied examples did not run `251fc58` and the `docs(...)` commits |
| 29 dogfood | building a screen with the library | server-sorted table re-sorted on the client `2e5dafb` |
| 30 gaps | missing features | same table sorting `2e5dafb`; async search dropped matches `8cc7696`; fixed English table text `2e5dafb` |

## Guard tests

Multi-line imports and more slop patterns are now checked (`e377ec5`). Label keys have a guard (`3745c0e`). A component that enforces a contract check must list `requires`.

`requires-rules.test.ts` asserts each contract rule by its id.

## Backlog

v0.6.1 closes the rest of this audit, which includes the medium and low findings. `CHANGELOG.md` lists the changes. Four proposals were not built:

| Proposal | Decision | Reason |
|---|---|---|
| 01-Prop1: one CSS source list per component | Not built | The package README documents the cost and the `@source` line. A list per component must also follow every internal import. An incomplete list removes styles without an error. |
| 05-P1: one URL policy for the whole app | Not built | Each component that renders a link filters script URLs through `lib/safe-href.ts`. A policy that an app can relax adds a way to turn that filter off. |
| 27-P1: screenshot comparison | Not built | Font rendering differs between macOS and the CI runners, so the images must be kept per platform. The contrast tests, the class check and the browser sweep cover the defects that this audit found. |
| 27-P4: mutation check for contract calls | Moves to the test clean-up | The clean-up replaces repeated component tests with shared matrices. It must break each rule on purpose to prove that a matrix finds the defect. |
