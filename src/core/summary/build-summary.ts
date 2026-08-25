import type { MemberRecord } from '../model/member-record.js';
import type { ReportIdentification, RunSummary } from '../model/run-summary.js';
import type { MappingResult } from '../mapping/resolve-mapping.js';
import type { GroupResult } from '../group/group-members.js';

export interface SummaryInput {
  sourceRowCount: number;
  identification: ReportIdentification;
  mapping: MappingResult;
  group: GroupResult;
}

/** Assembled before any file is produced (SC-005) and carrying no field values (SC-006). */
export function buildSummary({ sourceRowCount, identification, mapping, group }: SummaryInput): RunSummary {
  return {
    sourceRowCount,
    memberCount: group.members.length,
    rejectedRows: group.rejectedRows,
    identification,
    mappings: mapping.mappings,
    disabledCapabilities: mapping.disabledCapabilities,
    unmatchedPlaceholders: [],
    placeholderCounts: { mergeField: 0, textToken: 0 },
    unsupportedPdfFeatures: [],
    incompleteRecords: [],
    clippedMembers: [],
    detectedLayout: null,
  };
}

/** True when some rows were rejected, so the run must be reported as partial (FR-004). */
export function isPartial(summary: RunSummary): boolean {
  return summary.rejectedRows.length > 0;
}

export function membersWithFlags(members: MemberRecord[]): MemberRecord[] {
  return members.filter((m) => m.flags.length > 0);
}
