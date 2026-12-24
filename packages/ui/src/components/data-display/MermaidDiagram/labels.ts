/** Built-in strings of MermaidDiagram. Parser messages and the generated text version are not part of this set. */
export const DEFAULT_MERMAID_LABELS = {
  errorUnsupported: 'Diagram type not supported: {type}',
  errorEmpty: 'Nothing to draw',
  errorLimit: 'Diagram is too large',
  errorSyntax: 'Syntax error at line {line}, column {column}',
  errorLine: 'Source line with the error',
  scrollable: '{name}, scrollable diagram',
  showText: 'Show as text',
  hideText: 'Hide text version',
  showSource: 'Show source',
  hideSource: 'Hide source',
  sourceName: 'Mermaid source',
  zoomControls: 'Diagram zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomReset: 'Reset zoom',
  zoomable: '{name}, zoomable diagram',
}

export type MermaidDiagramLabels = Partial<Record<keyof typeof DEFAULT_MERMAID_LABELS, string>>
