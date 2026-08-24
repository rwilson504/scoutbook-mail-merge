import type { ReportIdentification } from '../model/run-summary.js';
import type { SourceReport } from '../model/source-report.js';
import type { ReportTypeDefinition } from './report-type.js';
import { normalizeHeader } from './report-type.js';
import { REPORT_TYPES } from './index.js';

export interface UnknownReportError {
  expectedColumnsByType: { reportTypeId: string; displayName: string; missing: string[] }[];
  unplaceableColumns: string[];
}

/**
 * Scores each known report type by matched signature headers. The highest score wins;
 * a tie surfaces as ambiguous. No match produces `unknown`, which the caller must present
 * as a named-columns error before offering manual mapping (FR-001c).
 */
export function identifyReport(
  report: SourceReport,
  types: ReportTypeDefinition[] = REPORT_TYPES,
): ReportIdentification {
  const present = new Set(report.columns.map(normalizeHeader));

  const scored = types
    .map((type) => ({
      reportTypeId: type.id,
      matchedColumns: type.signature.filter((h) => present.has(normalizeHeader(h))).length,
      required: type.signature.length,
    }))
    .filter((s) => s.matchedColumns > 0)
    .sort((a, b) => b.matchedColumns - a.matchedColumns);

  const best = scored[0];
  const complete = scored.filter((s) => s.matchedColumns === s.required);

  if (complete.length === 1) {
    const winner = complete[0]!;
    return {
      status: 'identified',
      reportTypeId: winner.reportTypeId,
      wasOverridden: false,
      candidates: scored.map(({ reportTypeId, matchedColumns }) => ({ reportTypeId, matchedColumns })),
      unplaceableColumns: unplaceable(report, types, winner.reportTypeId),
    };
  }

  if (complete.length > 1) {
    return {
      status: 'ambiguous',
      reportTypeId: complete[0]!.reportTypeId,
      wasOverridden: false,
      candidates: complete.map(({ reportTypeId, matchedColumns }) => ({ reportTypeId, matchedColumns })),
      unplaceableColumns: [],
    };
  }

  return {
    status: 'unknown',
    reportTypeId: null,
    wasOverridden: false,
    candidates: best ? scored.map(({ reportTypeId, matchedColumns }) => ({ reportTypeId, matchedColumns })) : [],
    unplaceableColumns: report.columns.slice(),
  };
}

/** The columns the winning type could not place — half of the FR-001c error message. */
function unplaceable(report: SourceReport, types: ReportTypeDefinition[], winnerId: string): string[] {
  const type = types.find((t) => t.id === winnerId);
  if (!type) return [];
  const claimed = new Set(Object.values(type.fieldMap).map((c) => normalizeHeader(c as string)));
  return report.columns.filter((c) => !claimed.has(normalizeHeader(c)));
}

/** Applied when the leader picks a type themselves (FR-001b). */
export function overrideReportType(
  report: SourceReport,
  reportTypeId: string,
  types: ReportTypeDefinition[] = REPORT_TYPES,
): ReportIdentification {
  return {
    status: 'identified',
    reportTypeId,
    wasOverridden: true,
    candidates: [],
    unplaceableColumns: unplaceable(report, types, reportTypeId),
  };
}

/** The expected-column half of the FR-001c error. */
export function describeExpectedColumns(
  report: SourceReport,
  types: ReportTypeDefinition[] = REPORT_TYPES,
): UnknownReportError {
  const present = new Set(report.columns.map(normalizeHeader));
  return {
    expectedColumnsByType: types.map((type) => ({
      reportTypeId: type.id,
      displayName: type.displayName,
      missing: type.signature.filter((h) => !present.has(normalizeHeader(h))),
    })),
    unplaceableColumns: report.columns.slice(),
  };
}
