/**
 * What the PDF renderer reproduces from a Word template, published so a leader can tell before
 * they build a template rather than after the layout surprises them (FR-016a). The inverse — the
 * features that fire an unsupported-formatting warning — lives with the parsers that detect them.
 *
 * `element` is the OOXML element the parser actually reads, which keeps this list honest: the
 * accompanying test fails if a named element no longer appears in the layout source.
 */
export interface SupportedFeature {
  readonly element: string;
  readonly label: string;
}

export interface SupportedFeatureGroup {
  readonly area: string;
  readonly features: readonly SupportedFeature[];
}

export const SUPPORTED_PDF_FEATURES: readonly SupportedFeatureGroup[] = [
  {
    area: 'Text',
    features: [
      { element: 'w:b', label: 'Bold' },
      { element: 'w:i', label: 'Italic' },
      { element: 'w:u', label: 'Underline' },
      { element: 'w:sz', label: 'Font size' },
      { element: 'w:color', label: 'Font colour' },
      { element: 'w:rFonts', label: 'Font family, substituted when the font is unavailable' },
      { element: 'w:tab', label: 'Tabs' },
      { element: 'w:br', label: 'Line breaks and page breaks' },
    ],
  },
  {
    area: 'Paragraphs',
    features: [
      { element: 'w:jc', label: 'Left, centre, right, and justified alignment' },
      { element: 'w:spacing', label: 'Space before and after, and line spacing' },
      { element: 'w:ind', label: 'Left and first-line indents' },
      { element: 'w:pageBreakBefore', label: 'Page break before a paragraph' },
      { element: 'w:numPr', label: 'Bulleted and numbered lists' },
    ],
  },
  {
    area: 'Tables',
    features: [
      { element: 'w:tblGrid', label: 'Column widths' },
      { element: 'w:tcW', label: 'Cell widths' },
      { element: 'w:gridSpan', label: 'Cells spanning several columns' },
      { element: 'w:tcBorders', label: 'Cell and table borders' },
      { element: 'w:shd', label: 'Cell shading' },
      { element: 'w:trHeight', label: 'Row height, both "at least" and "exactly"' },
      { element: 'w:textDirection', label: 'Counterclockwise cell text (bottom-to-top) in exact-height rows' },
    ],
  },
  {
    area: 'Page',
    features: [
      { element: 'w:pgSz', label: 'Page size and orientation' },
      { element: 'w:pgMar', label: 'Page margins' },
    ],
  },
];
