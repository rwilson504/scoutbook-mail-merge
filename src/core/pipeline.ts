import type { MemberRecord } from './model/member-record.js';
import type { FieldId } from './model/fields.js';
import type { RunSummary } from './model/run-summary.js';
import type { SourceReport } from './model/source-report.js';
import { identifyReport, overrideReportType } from './reports/identify.js';
import { findReportType } from './reports/index.js';
import { resolveMapping } from './mapping/resolve-mapping.js';
import { groupMembers } from './group/group-members.js';
import { buildSummary } from './summary/build-summary.js';

export interface PipelineOptions {
  reportTypeId?: string;
  manualMapping?: Partial<Record<FieldId, string>>;
}

export interface PipelineResult {
  members: MemberRecord[];
  summary: RunSummary;
}

/** The whole pure path: report in, canonical records and a run summary out. */
export function runPipeline(report: SourceReport, options: PipelineOptions = {}): PipelineResult {
  const identification = options.reportTypeId
    ? overrideReportType(report, options.reportTypeId)
    : identifyReport(report);

  const definition = identification.reportTypeId ? (findReportType(identification.reportTypeId) ?? null) : null;
  const mapping = resolveMapping(report, definition, options.manualMapping);
  const group = groupMembers(report, definition, mapping);

  return {
    members: group.members,
    summary: buildSummary({ sourceRowCount: report.rowCount, identification, mapping, group }),
  };
}
