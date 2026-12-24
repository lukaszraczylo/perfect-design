/**
 * Focus indicator for scrollable regions (`tabindex="0"` panels, code blocks) that sit inside an
 * `overflow-hidden` frame: an inset outline is never clipped, unlike the outward ring of `focusRing`.
 * The outline stays visible in forced-colors mode.
 *
 * `outline-2` only sets the width. `focus-visible:outline-solid` keeps the style even where another class sets it to none
 * (verified in Chrome: computed outline-style stayed `none`).
 */
export const insetFocus = 'focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring'

/** For a `bg-primary` surface: focus outlines take the foreground colour and text fields keep their own surface. */
export const onPrimary =
  '**:focus-visible:outline-2 **:focus-visible:outline-solid **:focus-visible:outline-offset-2 **:focus-visible:outline-primary-foreground **:not-read-only:bg-background **:not-read-only:text-foreground'

/** Set on a `bg-primary` band: keeps the colour pair under its own names, so that a slot container can swap it. */
export const bandPair = { '--pd-band': 'var(--primary)', '--pd-on-band': 'var(--primary-foreground)' }

/** Set on an actions or form container of such a band: primary-coloured controls invert and stay readable. */
export const invertedPrimary = { '--primary': 'var(--pd-on-band)', '--primary-foreground': 'var(--pd-band)' }
