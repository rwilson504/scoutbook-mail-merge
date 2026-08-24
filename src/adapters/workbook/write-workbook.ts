import writeXlsxFile from 'write-excel-file/universal';
import type { MemberRecord } from '../../core/model/member-record.js';
import type { OutputColumn } from '../../core/filter/columns.js';
import { cellValue } from '../../core/filter/columns.js';
import { deterministicBlob } from '../archive/deterministic.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Pure: the sheet a workbook is built from, so it can be asserted without touching a library. */
export function buildSheetRows(
  members: readonly MemberRecord[],
  columns: readonly OutputColumn[],
): string[][] {
  return [
    columns.map((c) => c.header),
    ...members.map((member) => columns.map((c) => cellValue(member, c.fieldId))),
  ];
}

export async function writeWorkbook(
  members: readonly MemberRecord[],
  columns: readonly OutputColumn[],
): Promise<Blob> {
  const rows = buildSheetRows(members, columns);

  const sheetData = rows.map((row, rowIndex) =>
    row.map((value) => ({
      value,
      type: String,
      // '@' stops Excel reinterpreting member ids and den numbers as numbers.
      format: '@',
      fontWeight: rowIndex === 0 ? ('bold' as const) : undefined,
    })),
  );

  const blob = await writeXlsxFile(sheetData, {
    sheet: 'Members',
    stickyRowsCount: 1,
    columns: columns.map(() => ({ width: 28 })),
  }).toBlob();

  return deterministicBlob(blob, XLSX_MIME);
}
