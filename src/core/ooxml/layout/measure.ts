import type { FontStyle } from '../font-map.js';
import { contentHeight, contentWidth } from './sections.js';
import type {
  Block,
  LayoutDocument,
  PageGeometry,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from './types.js';

/** Supplied by the PDF adapter, which owns the real font metrics. */
export interface MeasuredFont {
  widthOfText(text: string, sizePt: number): number;
  lineHeight(sizePt: number): number;
  ascent(sizePt: number): number;
}

export type FontLookup = (family: string, style: FontStyle) => MeasuredFont;

export type RunStyle = Omit<TextRun, 'text'>;

/** Coordinates are top-left origin with y increasing downward; the adapter flips for PDF. */
export interface PlacedText {
  readonly text: string;
  readonly rotationDegrees?: number;
  readonly xPt: number;
  readonly baselinePt: number;
  readonly style: RunStyle;
}

export interface PlacedRect {
  readonly xPt: number;
  readonly yPt: number;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly color: string;
}

export interface PlacedLine {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly thicknessPt: number;
  readonly color: string;
}

export interface PlacedPage {
  readonly texts: readonly PlacedText[];
  readonly rects: readonly PlacedRect[];
  readonly lines: readonly PlacedLine[];
}

export interface PaginatedDocument {
  readonly page: PageGeometry;
  readonly pages: readonly PlacedPage[];
  readonly overflowed: boolean;
  /** True when an exact-height row was too small for its content (FR-016d). */
  readonly clipped: boolean;
  /** True when an exact-height line was too small for its own text, so lines overlap (FR-016f). */
  readonly overlapped: boolean;
}

/** Word's default cell padding, in points. */
const CELL_PADDING = 5.4;
const BORDER_COLOR = '000000';

interface Segment {
  readonly text: string;
  readonly style: RunStyle;
  readonly widthPt: number;
}

interface Line {
  readonly segments: readonly Segment[];
  readonly heightPt: number;
  readonly ascentPt: number;
  readonly widthPt: number;
}

function styleOfRun(run: TextRun): RunStyle {
  return {
    fontFamily: run.fontFamily,
    sizePt: run.sizePt,
    bold: run.bold,
    italic: run.italic,
    underline: run.underline,
    color: run.color,
  };
}

function fontStyle(style: RunStyle): FontStyle {
  if (style.bold && style.italic) return 'boldItalic';
  if (style.bold) return 'bold';
  if (style.italic) return 'italic';
  return 'regular';
}

/** Splits into words while keeping the trailing spaces attached, so widths stay accurate. */
function tokenize(text: string): string[] {
  return text.match(/\s+|[^\s]+/g) ?? [];
}

function measureLine(segments: readonly Segment[], fonts: FontLookup): Line {
  let heightPt = 0;
  let ascentPt = 0;
  let widthPt = 0;

  for (const segment of segments) {
    const font = fonts(segment.style.fontFamily, fontStyle(segment.style));
    heightPt = Math.max(heightPt, font.lineHeight(segment.style.sizePt));
    ascentPt = Math.max(ascentPt, font.ascent(segment.style.sizePt));
    widthPt += segment.widthPt;
  }

  return { segments, heightPt, ascentPt, widthPt };
}

/** An empty paragraph still occupies a line, so its own run style sets the height. */
function emptyLine(paragraph: Paragraph, fonts: FontLookup): Line {
  const style = paragraph.runs[0] ? styleOfRun(paragraph.runs[0]) : undefined;
  if (!style) return { segments: [], heightPt: 12, ascentPt: 9.6, widthPt: 0 };

  const font = fonts(style.fontFamily, fontStyle(style));
  return {
    segments: [],
    heightPt: font.lineHeight(style.sizePt),
    ascentPt: font.ascent(style.sizePt),
    widthPt: 0,
  };
}

function wrapParagraph(paragraph: Paragraph, availableWidth: number, fonts: FontLookup): Line[] {
  const lines: Line[] = [];
  let current: Segment[] = [];
  let currentWidth = 0;
  let isFirstLine = true;

  const widthFor = (): number =>
    Math.max(availableWidth - (isFirstLine ? paragraph.indentFirstLinePt : 0), 1);

  const flush = (): void => {
    lines.push(measureLine(current, fonts));
    current = [];
    currentWidth = 0;
    isFirstLine = false;
  };

  for (const run of paragraph.runs) {
    const style = styleOfRun(run);
    const font = fonts(style.fontFamily, fontStyle(style));

    // A run with no text is a hard line break the parser split out.
    if (run.text === '') {
      if (paragraph.runs.length > 1) flush();
      continue;
    }

    for (const token of tokenize(run.text)) {
      const width = font.widthOfText(token, style.sizePt);
      const isSpace = /^\s+$/.test(token);

      if (!isSpace && currentWidth + width > widthFor() && currentWidth > 0) flush();

      // A single token wider than the line is broken by character rather than left to overflow.
      if (!isSpace && width > widthFor()) {
        let piece = '';
        let pieceWidth = 0;

        for (const char of token) {
          const charWidth = font.widthOfText(char, style.sizePt);
          if (pieceWidth + charWidth > widthFor() && piece !== '') {
            current.push({ text: piece, style, widthPt: pieceWidth });
            flush();
            piece = '';
            pieceWidth = 0;
          }
          piece += char;
          pieceWidth += charWidth;
        }

        if (piece !== '') {
          current.push({ text: piece, style, widthPt: pieceWidth });
          currentWidth += pieceWidth;
        }
        continue;
      }

      // Leading spaces on a wrapped line are dropped, as Word does.
      if (isSpace && currentWidth === 0) continue;

      current.push({ text: token, style, widthPt: width });
      currentWidth += width;
    }
  }

  if (current.length > 0 || lines.length === 0) {
    if (current.length === 0) lines.push(emptyLine(paragraph, fonts));
    else flush();
  }

  return lines;
}

function alignmentOffset(paragraph: Paragraph, line: Line, availableWidth: number): number {
  if (paragraph.alignment === 'center') return Math.max((availableWidth - line.widthPt) / 2, 0);
  if (paragraph.alignment === 'right') return Math.max(availableWidth - line.widthPt, 0);
  return 0;
}

interface Cursor {
  page: { texts: PlacedText[]; rects: PlacedRect[]; lines: PlacedLine[] };
  y: number;
}

class Pager {
  readonly pages: { texts: PlacedText[]; rects: PlacedRect[]; lines: PlacedLine[] }[] = [];
  overflowed = false;
  clipped = false;
  overlapped = false;
  private cursor: Cursor;

  constructor(private readonly page: PageGeometry) {
    this.cursor = { page: { texts: [], rects: [], lines: [] }, y: page.marginTopPt };
    this.pages.push(this.cursor.page);
  }

  get y(): number {
    return this.cursor.y;
  }

  set y(value: number) {
    this.cursor.y = value;
  }

  get bottom(): number {
    return this.page.heightPt - this.page.marginBottomPt;
  }

  get current(): Cursor['page'] {
    return this.cursor.page;
  }

  newPage(): void {
    this.cursor = { page: { texts: [], rects: [], lines: [] }, y: this.page.marginTopPt };
    this.pages.push(this.cursor.page);
  }

  ensure(heightPt: number): void {
    if (this.y + heightPt <= this.bottom) return;

    if (this.y > this.page.marginTopPt) this.newPage();
    else this.overflowed = true; // taller than a whole page; drawn anyway rather than dropped
  }
}

function placeParagraph(
  paragraph: Paragraph,
  pager: Pager,
  left: number,
  availableWidth: number,
  fonts: FontLookup,
): void {
  const indent = paragraph.indentLeftPt + (paragraph.marker?.indentPt ?? 0);
  const width = Math.max(availableWidth - indent, 1);
  const lines = wrapParagraph(paragraph, width, fonts);

  pager.y += paragraph.spaceBeforePt;

  lines.forEach((line, index) => {
    const advance = resolveLineAdvance(paragraph, line.heightPt);

    // Word draws the next line at the stated height even when the text is taller, so the lines
    // overlap. That is reproduced rather than spaced out, and reported instead (FR-016f).
    if (paragraph.lineRule === 'exact' && advance < line.heightPt) pager.overlapped = true;

    pager.ensure(advance);

    const baseline = pager.y + line.ascentPt;
    let x = left + indent + alignmentOffset(paragraph, line, width) +
      (index === 0 ? paragraph.indentFirstLinePt : 0);

    if (index === 0 && paragraph.marker) {
      const style = line.segments[0]?.style ?? styleOfRun({ ...paragraph.runs[0]! });
      const markerText = `${paragraph.marker.text} `;
      const font = fonts(style.fontFamily, fontStyle(style));

      pager.current.texts.push({
        text: markerText,
        xPt: left + paragraph.indentLeftPt + paragraph.marker.indentPt -
          font.widthOfText(markerText, style.sizePt),
        baselinePt: baseline,
        style,
      });
    }

    for (const segment of line.segments) {
      if (segment.text.trim() !== '') {
        pager.current.texts.push({ text: segment.text, xPt: x, baselinePt: baseline, style: segment.style });

        if (segment.style.underline) {
          const offset = baseline + segment.style.sizePt * 0.1;
          pager.current.lines.push({
            x1: x,
            y1: offset,
            x2: x + segment.widthPt,
            y2: offset,
            thicknessPt: Math.max(segment.style.sizePt * 0.05, 0.4),
            color: segment.style.color,
          });
        }
      }
      x += segment.widthPt;
    }

    pager.y += advance;
  });

  pager.y += paragraph.spaceAfterPt;
}

function blockHeight(
  blocks: readonly Block[],
  availableWidth: number,
  fonts: FontLookup,
  page: PageGeometry,
): number {
  const probe = new Pager({ ...page, heightPt: Number.MAX_SAFE_INTEGER });
  layoutBlocks(blocks, probe, 0, availableWidth, fonts, page);
  return probe.y - page.marginTopPt;
}

/** Word's rule: `atLeast` grows to fit, `exact` holds its height, anything else follows content. */
function resolveRowHeight(row: TableRow, naturalPt: number): number {
  if (row.heightPt === undefined) return naturalPt;
  if (row.heightRule === 'exact') return row.heightPt;
  if (row.heightRule === 'atLeast') return Math.max(row.heightPt, naturalPt);
  return naturalPt;
}

/** The same rule one level down, for a line rather than a row (FR-016e). */
function resolveLineAdvance(paragraph: Paragraph, naturalPt: number): number {
  if (paragraph.lineHeightPt === undefined) return naturalPt * paragraph.lineSpacing;
  if (paragraph.lineRule === 'exact') return paragraph.lineHeightPt;
  if (paragraph.lineRule === 'atLeast') return Math.max(paragraph.lineHeightPt, naturalPt);
  return naturalPt * paragraph.lineSpacing;
}

function placeTable(
  table: Table,
  pager: Pager,
  left: number,
  fonts: FontLookup,
  page: PageGeometry,
): void {
  for (const row of table.rows) {
    const heights = row.cells.map((cell) =>
      cell.textDirection === 'btLr' ? 0 : blockHeight(cell.blocks, Math.max(cell.widthPt - CELL_PADDING * 2, 1), fonts, page),
    );
    const naturalHeight = Math.max(...heights, 0) + CELL_PADDING * 2;
    const rowHeight = resolveRowHeight(row, naturalHeight);

    pager.ensure(rowHeight);
    const top = pager.y;
    let x = left;

    for (const cell of row.cells) {
      drawCellFrame(cell, pager, x, top, rowHeight);

      if (cell.textDirection === 'btLr') {
        placeRotatedCell(cell, pager, x, top, rowHeight, fonts, page);
        x += cell.widthPt;
        continue;
      }

      const inner = new Pager({ ...page, heightPt: Number.MAX_SAFE_INTEGER });
      layoutBlocks(
        cell.blocks,
        inner,
        x + CELL_PADDING,
        Math.max(cell.widthPt - CELL_PADDING * 2, 1),
        fonts,
        page,
      );

      const shift = top + CELL_PADDING - page.marginTopPt;
      // A line whose baseline sits past the row keeps the card's geometry by being dropped.
      const floor = top + rowHeight - CELL_PADDING;

      for (const text of inner.pages[0]!.texts) {
        const baselinePt = text.baselinePt + shift;
        if (baselinePt > floor) pager.clipped = true;
        else pager.current.texts.push({ ...text, baselinePt });
      }
      for (const rect of inner.pages[0]!.rects) {
        const yPt = rect.yPt + shift;
        if (yPt + rect.heightPt <= floor) pager.current.rects.push({ ...rect, yPt });
      }
      for (const line of inner.pages[0]!.lines) {
        const y1 = line.y1 + shift;
        const y2 = line.y2 + shift;
        if (Math.max(y1, y2) <= floor) pager.current.lines.push({ ...line, y1, y2 });
      }

      x += cell.widthPt;
    }

    pager.y = top + rowHeight;
  }
}

function placeRotatedCell(
  cell: TableCell,
  pager: Pager,
  left: number,
  top: number,
  height: number,
  fonts: FontLookup,
  page: PageGeometry,
): void {
  const inner = new Pager({ ...page, marginTopPt: 0, heightPt: Number.MAX_SAFE_INTEGER });
  const textWidth = Math.max(height - CELL_PADDING * 2, 1);
  const textHeight = Math.max(cell.widthPt - CELL_PADDING * 2, 1);
  layoutBlocks(cell.blocks, inner, 0, textWidth, fonts, { ...page, marginTopPt: 0 });
  const originX = left + CELL_PADDING;
  const originY = top + height - CELL_PADDING;
  pager.overlapped ||= inner.overlapped;
  pager.clipped ||= inner.clipped || inner.pages.length > 1;
  for (const text of inner.pages[0]!.texts) {
    if (text.baselinePt > textHeight) {
      pager.clipped = true;
      continue;
    }
    pager.current.texts.push({
      ...text,
      xPt: originX + text.baselinePt,
      baselinePt: originY - text.xPt,
      rotationDegrees: (text.rotationDegrees ?? 0) + 90,
    });
  }
  for (const line of inner.pages[0]!.lines) {
    if (Math.max(line.y1, line.y2) > textHeight) continue;
    pager.current.lines.push({ ...line,
      x1: originX + line.y1, y1: originY - line.x1,
      x2: originX + line.y2, y2: originY - line.x2,
    });
  }
  for (const rect of inner.pages[0]!.rects) {
    if (rect.yPt + rect.heightPt > textHeight) continue;
    pager.current.rects.push({ ...rect,
      xPt: originX + rect.yPt, yPt: originY - rect.xPt - rect.widthPt,
      widthPt: rect.heightPt, heightPt: rect.widthPt,
    });
  }
}

function drawCellFrame(
  cell: TableCell,
  pager: Pager,
  x: number,
  top: number,
  height: number,
): void {
  if (cell.shading) {
    pager.current.rects.push({
      xPt: x,
      yPt: top,
      widthPt: cell.widthPt,
      heightPt: height,
      color: cell.shading,
    });
  }

  const right = x + cell.widthPt;
  const bottom = top + height;
  const edges: [number, number, number, number, number][] = [
    [cell.borders.top, x, top, right, top],
    [cell.borders.bottom, x, bottom, right, bottom],
    [cell.borders.left, x, top, x, bottom],
    [cell.borders.right, right, top, right, bottom],
  ];

  for (const [thickness, x1, y1, x2, y2] of edges) {
    if (thickness > 0) {
      pager.current.lines.push({ x1, y1, x2, y2, thicknessPt: thickness, color: BORDER_COLOR });
    }
  }
}

function layoutBlocks(
  blocks: readonly Block[],
  pager: Pager,
  left: number,
  availableWidth: number,
  fonts: FontLookup,
  page: PageGeometry,
): void {
  for (const block of blocks) {
    if (block.kind === 'page-break') pager.newPage();
    else if (block.kind === 'paragraph') placeParagraph(block, pager, left, availableWidth, fonts);
    else placeTable(block, pager, left, fonts, page);
  }
}

export function paginate(document: LayoutDocument, fonts: FontLookup): PaginatedDocument {
  const pager = new Pager(document.page);

  layoutBlocks(
    document.blocks,
    pager,
    document.page.marginLeftPt,
    contentWidth(document.page),
    fonts,
    document.page,
  );

  return {
    page: document.page,
    pages: pager.pages,
    overflowed: pager.overflowed || contentHeight(document.page) <= 0,
    clipped: pager.clipped,
    overlapped: pager.overlapped,
  };
}
