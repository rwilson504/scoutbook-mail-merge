/** The subset of Word layout the PDF renderer reproduces, in points. */

export const TWIPS_PER_POINT = 20;
export const EIGHTHS_PER_POINT = 8;

export function twipsToPoints(twips: number): number {
  return twips / TWIPS_PER_POINT;
}

export type Alignment = 'left' | 'center' | 'right' | 'justify';

export interface PageGeometry {
  readonly widthPt: number;
  readonly heightPt: number;
  readonly marginTopPt: number;
  readonly marginRightPt: number;
  readonly marginBottomPt: number;
  readonly marginLeftPt: number;
}

export interface TextRun {
  readonly text: string;
  readonly fontFamily: string;
  readonly sizePt: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  /** `RRGGBB`, already resolved away from Word's `auto`. */
  readonly color: string;
}

export interface ListMarker {
  readonly text: string;
  readonly indentPt: number;
}

export interface Paragraph {
  readonly kind: 'paragraph';
  readonly runs: readonly TextRun[];
  readonly alignment: Alignment;
  readonly spaceBeforePt: number;
  readonly spaceAfterPt: number;
  /** A multiplier, and only meaningful when `lineRule` is `auto`. */
  readonly lineSpacing: number;
  /** Absent unless the template states one; `lineRule` says what it means. */
  readonly lineHeightPt?: number;
  readonly lineRule: HeightRule;
  readonly indentLeftPt: number;
  readonly indentFirstLinePt: number;
  readonly marker?: ListMarker;
  /** A break Word placed before this paragraph, honoured during pagination. */
  readonly pageBreakBefore: boolean;
}

export interface CellBorders {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface TableCell {
  readonly blocks: readonly Block[];
  readonly textDirection?: 'btLr';
  readonly widthPt: number;
  readonly columnSpan: number;
  readonly shading?: string;
  readonly borders: CellBorders;
}

/** Word's `w:hRule` and `w:lineRule`: grow past the stated height, hold to it exactly, or ignore it. */
export type HeightRule = 'auto' | 'atLeast' | 'exact';

export interface TableRow {
  readonly cells: readonly TableCell[];
  /** Absent unless the template states one; `heightRule` says what it means. */
  readonly heightPt?: number;
  readonly heightRule: HeightRule;
}

export interface Table {
  readonly kind: 'table';
  readonly rows: readonly TableRow[];
  readonly columnWidthsPt: readonly number[];
}

export interface PageBreak {
  readonly kind: 'page-break';
}

export type Block = Paragraph | Table | PageBreak;

/** Named so the leader can act on it, never carrying document text (FR-024). */
export interface LayoutWarning {
  readonly feature: string;
  readonly detail?: string;
}

export interface LayoutDocument {
  readonly page: PageGeometry;
  readonly blocks: readonly Block[];
  readonly warnings: readonly LayoutWarning[];
}

export const DEFAULT_RUN: Omit<TextRun, 'text'> = {
  fontFamily: 'Calibri',
  sizePt: 11,
  bold: false,
  italic: false,
  underline: false,
  color: '000000',
};

export const NO_BORDERS: CellBorders = { top: 0, right: 0, bottom: 0, left: 0 };
