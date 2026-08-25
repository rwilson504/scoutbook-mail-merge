import type { Capability, FieldId } from './fields.js';

export type IdentificationStatus = 'identified' | 'ambiguous' | 'unknown';

export interface ReportIdentification {
  status: IdentificationStatus;
  reportTypeId: string | null;
  wasOverridden: boolean;
  candidates: { reportTypeId: string; matchedColumns: number }[];
  /** Named alongside the expected set in the FR-001c error. */
  unplaceableColumns: string[];
}

export type MappingOrigin = 'auto' | 'derived' | 'manual' | 'unmapped';

export interface FieldMapping {
  fieldId: FieldId;
  sourceColumn: string | null;
  origin: MappingOrigin;
  requiredBy: Capability[];
}

export type RowRejectionReason = 'no-member-key' | 'blank-row';

export interface RunSummary {
  sourceRowCount: number;
  memberCount: number;
  rejectedRows: { sourceRowIndex: number; reason: RowRejectionReason }[];
  identification: ReportIdentification;
  mappings: FieldMapping[];
  disabledCapabilities: { capability: Capability; missingFieldIds: FieldId[] }[];
  unmatchedPlaceholders: string[];
  placeholderCounts: { mergeField: number; textToken: number };
  unsupportedPdfFeatures: string[];
  incompleteRecords: { memberKey: string; missingFieldIds: FieldId[] }[];
  /** Named by member, never by the content that was cut (FR-016d, FR-024). */
  clippedMembers: { memberKey: string }[];
  detectedLayout: 'one-per-page' | 'record-block' | null;
}
