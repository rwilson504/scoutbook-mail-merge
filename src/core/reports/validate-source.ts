import type { RawRow, SourceReport } from '../model/source-report.js';
import { SourceReportError } from '../model/source-report.js';
import { normalizeHeader } from './report-type.js';

/**
 * Turns raw parsed rows into a SourceReport, rejecting anything that is not delimited data
 * with a header row (FR-002). Duplicate headers are suffixed so no column is silently lost.
 */
export function buildSourceReport(fileName: string, headers: string[], rows: string[][]): SourceReport {
  if (headers.length === 0) throw new SourceReportError('empty-file');

  const trimmed = headers.map((h) => h.replace(/^\uFEFF/, '').trim());
  if (trimmed.every((h) => h === '')) throw new SourceReportError('no-header-row');
  if (trimmed.length === 1 && rows.some((r) => (r[0] ?? '').includes('\t')))
    throw new SourceReportError('not-delimited');

  const columns = disambiguate(trimmed);
  const dataRows = rows.filter((r) => r.some((cell) => (cell ?? '').trim() !== ''));
  if (dataRows.length === 0) throw new SourceReportError('no-data-rows');

  const mapped: RawRow[] = dataRows.map((row) => {
    const record: RawRow = {};
    columns.forEach((col, i) => {
      record[col] = (row[i] ?? '').trim();
    });
    return record;
  });

  return { fileName, columns, rows: mapped, rowCount: mapped.length };
}

function disambiguate(headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((header, index) => {
    const label = header === '' ? `Column ${index + 1}` : header;
    const key = normalizeHeader(label);
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    return count === 0 ? label : `${label} (${count + 1})`;
  });
}
