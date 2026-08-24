import Papa from 'papaparse';
import { buildSourceReport } from '../../core/reports/validate-source.js';
import type { SourceReport } from '../../core/model/source-report.js';
import { SourceReportError } from '../../core/model/source-report.js';

/** Handles quoted fields, embedded newlines, and a UTF-8 BOM — all present in real exports. */
export function parseCsvText(fileName: string, text: string): SourceReport {
  const result = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' });

  if (result.data.length === 0) throw new SourceReportError('empty-file');

  const [headers, ...rows] = result.data;
  return buildSourceReport(fileName, headers ?? [], rows);
}

export async function parseCsvFile(file: File): Promise<SourceReport> {
  return parseCsvText(file.name, await file.text());
}
