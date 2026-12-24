---
paths:
  - "packages/ui/src/components/**"
  - "packages/ui/src/lib/**"
  - "packages/ui/src/stores/**"
---

# Defects that came back in many components

Each item was a real defect, most of them in more than one component. Check a new or changed component against the list. Use the named helper, do not write a second one.

## Model and state
- **The model wins.** A parent can reject a change or clear the value. After each emit, show the model again (`useRejectableModel` in `forms/Field`). When a bound model returns to `undefined`, drop the local copy. If not, the screen shows a value that the app does not hold.
- **An explicit `false` is a value.** A controlled `open` that is `false` must stay closed.
- **Identify a record by the record, not by its position.** An open editor or a selection that holds an index writes to the wrong row after a sort. Compare raw objects: a deep `ref` wraps them, so `===` fails.
- **An untouched editor writes nothing.** Enter without an edit must not parse and emit the draft.
- **Undo reverts the change of the component**, not the whole snapshot, or it deletes what the app added later.

## Forms
- **Reset:** a native form reset changes no Vue model. Restore the initial or last loaded value and emit it (`useFormReset`). A value that the app sets directly after the reset wins.
- **Required:** a control without a native input does not block submit. Add a hidden required input and report its message to the Field (`useNativeValidation`). Remove the error when the input goes away.
- **Disabled:** disable the hidden input too, or the form posts its value.
- **Submit the plain value.** Localised text such as `1.000,5` must not reach a form post.
- **Input methods:** ignore Enter, Escape and arrow keys while `event.isComposing` is true.

## Focus
- **Never set native `disabled` on the focused button.** Focus falls to `body`. While it loads, use `aria-disabled` and block the click (`focusableWhileLoading` on Button).
- **When you remove the focused element, move the focus first.** This applies to dismiss, retry, clear and "mark all" buttons.
- **Tab must leave a popup** and continue after its trigger. The focus loop of a reka-ui popover cancels Tab.
- **Portalled content:** move the focus in from `onOpenAutoFocus`. A focus call from a watcher can run before the content exists.
- A key handler on a container must ignore events from buttons and text fields in its slots.

## Direction
- **reka-ui writes `dir="ltr"` when it gets no direction**, also on portalled content. Pass `useInheritedDirection()` (`lib/use-direction`) to each reka-ui root and portalled content.
- Swap ArrowLeft and ArrowRight in right-to-left layouts (`isRtl` in `lib/direction`). Ignore keys with a modifier (`hasModifier`): Alt+Left is the Back command.
- Digits, time segments, code and phone numbers stay left to right.

## Forced colours
- The browser removes backgrounds and box shadows. A selected, pressed or status state that uses only these disappears. Add a border or an outline, or use `forcedMark` (`lib/styles`).
- `outline-hidden` paints a solid outline in forced colours. Apply it only with a focus variant, never at rest.

## Server rendering
- Do not format a date, a time or a number with the locale or zone of the device before mount. Use English and the provider values first, then the browser locale after mount.
- Teleport only after mount. An open overlay in the server markup fails hydration.
- An image can fail before hydration, so the client gets no `error` event. Check `complete` and `naturalWidth` in `onMounted`.
- Generate ids with `useId`. A module counter collides between server and client.
- A `<div>` inside a `<p>` closes the paragraph. Inline components must render inline elements.

## Vue
- **Do not read `slots` in a `computed`.** The slots object is not reactive, so a slot that appears after mount never renders. Read slots in the template or in a function that runs on each render.
- A boolean in a prop union (`boolean | 'ring'`) and `keyof T` can compile to the wrong runtime type. The built package then warns although the source does not. Check with `pnpm check:consumer`.
- Changing the tag of an element (`aside` to `div`) remounts its content and loses its state.

## Text, locale and time
- Read `ConfigProvider` for the locale and the time zone. "Today" depends on the zone.
- An app that sets no locale must keep the format that it had before.
- Plural text goes through `pluralText` (`lib/plural`). Some languages have more than two forms.
- Role descriptions, fallback names and announced words ("carousel", "slide") are visible strings too.

## Links
- Pass each URL that comes from a prop or from data through `safeHref` (`lib/safe-href`). Do not write a local check: control characters inside `java\tscript:` pass a simple one.
- Render app links through the component from `NAV_LINK_KEY`, so that the router handles them.

## Size and speed
- Do not spread data into `Math.min(...values)`. A long array overflows the call stack. Use a loop.
- Do not filter or split the whole input for each row. Precompute it once.
- Do not write the size of an element in its own ResizeObserver callback. Safari reports a loop. Wait one frame.
- Limit input that expands: a small Markdown table can describe millions of cells.
- Windowed rows are opt-in, because browser search finds only rendered rows.
- When data does not fit the width, merge it. Do not clip it, because the newest item is at the clipped edge.
- A sticky or pinned cell takes its colour from `--pd-surface`, not from the page background.

## Live regions
- Announce the change, not the whole widget. A clock or a counter inside a live region speaks on each tick.

## Published types
- A new member of an exported labels or slot type is optional. A required member breaks an app that builds the full object.
- Export the props type of each part and the type of each `defineExpose`.
- Use `isDev()` (`lib/dev`) for development warnings. `import.meta.env` is fixed when the library is built.
