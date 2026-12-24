export interface DescriptionListLabels {
  /** Name of a copy button. `{term}` is the term. */
  copy: string
  /** Name of the copy button of an item without a `term` prop. */
  copyValue: string
  copied: string
  copyFailed: string
}

export const DESCRIPTION_LIST_LABELS: DescriptionListLabels = { copy: 'Copy {term}', copyValue: 'Copy value', copied: 'Copied', copyFailed: 'Copy failed' }
