import { at, attr, childElements, childrenNamed, type XmlElement } from '../xml.js';
import {
  type Block,
  type CellBorders,
  EIGHTHS_PER_POINT,
  type LayoutWarning,
  NO_BORDERS,
  type Table,
  type TableCell,
  type TableRow,
  twipsToPoints,
} from './types.js';
import type { NumberingState } from './lists.js';

/** Set by index.ts to avoid a cycle: a table cell holds blocks, which may hold another table. */
export type BlockReader = (
  container: XmlElement,
  numbering: NumberingState,
  warnings: LayoutWarning[],
) => Block[];

function borderWidth(borders: XmlElement | undefined, side: string): number {
  const edge = at(borders, side);
  if (!edge) return 0;

  const style = attr(edge, 'w:val');
  if (!style || style === 'none' || style === 'nil') return 0;

  const eighths = Number.parseFloat(attr(edge, 'w:sz') ?? '4');
  return Number.isFinite(eighths) ? eighths / EIGHTHS_PER_POINT : 0.5;
}

function readBorders(borders: XmlElement | undefined): CellBorders {
  if (!borders) return NO_BORDERS;

  return {
    top: borderWidth(borders, 'w:top'),
    right: borderWidth(borders, 'w:right') || borderWidth(borders, 'w:end'),
    bottom: borderWidth(borders, 'w:bottom'),
    left: borderWidth(borders, 'w:left') || borderWidth(borders, 'w:start'),
  };
}

function readShading(properties: XmlElement | undefined): string | undefined {
  const shading = at(properties, 'w:shd');
  const fill = attr(shading, 'w:fill');
  if (!fill || fill === 'auto' || attr(shading, 'w:val') === 'clear' && fill === 'FFFFFF') {
    return undefined;
  }
  return /^[0-9a-fA-F]{6}$/.test(fill) ? fill.toUpperCase() : undefined;
}

function gridWidths(table: XmlElement): number[] {
  return childrenNamed(at(table, 'w:tblGrid') ?? table, 'w:gridCol').map((column) =>
    twipsToPoints(Number.parseFloat(attr(column, 'w:w') ?? '0') || 0),
  );
}

/** Falls back to the grid when a cell states no width of its own. */
function cellWidth(properties: XmlElement | undefined, fromGrid: number): number {
  const width = at(properties, 'w:tcW');
  const type = attr(width, 'w:type');
  const value = Number.parseFloat(attr(width, 'w:w') ?? '');

  if (!Number.isFinite(value) || type === 'auto' || type === 'nil') return fromGrid;
  if (type === 'pct') return fromGrid; // resolved against the table, which the grid already gives
  return twipsToPoints(value) || fromGrid;
}

/**
 * Word omits `w:hRule` on a row it sized by dragging, and treats that as `atLeast` (FR-016c).
 * A row with no `w:trHeight` at all sizes to its content.
 */
function rowHeight(row: XmlElement): Pick<TableRow, 'heightPt' | 'heightRule'> {
  const stated = at(row, 'w:trPr', 'w:trHeight');
  if (!stated) return { heightRule: 'auto' };

  const points = twipsToPoints(Number.parseFloat(attr(stated, 'w:val') ?? '') || 0);
  const rule = attr(stated, 'w:hRule');

  if (points <= 0 || rule === 'auto') return { heightRule: 'auto' };

  return { heightPt: points, heightRule: rule === 'exact' ? 'exact' : 'atLeast' };
}

export function parseTable(
  table: XmlElement,
  numbering: NumberingState,
  warnings: LayoutWarning[],
  readBlocks: BlockReader,
): Table {
  const columnWidthsPt = gridWidths(table);
  const tableBorders = at(table, 'w:tblPr', 'w:tblBorders');
  const rows: TableRow[] = [];

  for (const row of childrenNamed(table, 'w:tr')) {
    const cells: TableCell[] = [];
    let column = 0;

    for (const cell of childElements(row)) {
      if (cell.name !== 'w:tc') continue;

      const properties = at(cell, 'w:tcPr');
      const span = Number.parseInt(attr(at(properties, 'w:gridSpan'), 'w:val') ?? '1', 10) || 1;
      const fromGrid = columnWidthsPt
        .slice(column, column + span)
        .reduce((total, width) => total + width, 0);

      if (at(properties, 'w:vMerge')) {
        warnings.push({ feature: 'merged cells', detail: 'vertically merged cells are drawn separately' });
      }

      const direction = attr(at(properties, 'w:textDirection'), 'w:val');
      const rotated = direction === 'btLr' && rowHeight(row).heightRule === 'exact';
      if (direction && direction !== 'lrTb' && !rotated) {
        warnings.push({ feature: 'cell text direction', detail: 'only counterclockwise text in exact-height rows is supported' });
      }

      cells.push({
        ...(rotated ? { textDirection: 'btLr' as const } : {}),
        blocks: readBlocks(cell, numbering, warnings),
        widthPt: cellWidth(properties, fromGrid),
        columnSpan: span,
        shading: readShading(properties),
        borders: readBorders(at(properties, 'w:tcBorders') ?? tableBorders),
      });

      column += span;
    }

    rows.push({ cells, ...rowHeight(row) });
  }

  return { kind: 'table', rows, columnWidthsPt };
}
