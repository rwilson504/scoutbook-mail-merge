export type RawRow = Record<string, string>;

export interface SourceReport {
  /** Display only. Must never reach preferences storage (FR-029). */
  fileName: string;
  columns: string[];
  rows: RawRow[];
  rowCount: number;
}

export type SourceRejectionReason =
  | 'not-delimited'
  | 'no-header-row'
  | 'no-data-rows'
  | 'empty-file';

export class SourceReportError extends Error {
  constructor(readonly reason: SourceRejectionReason) {
    super(reason);
    this.name = 'SourceReportError';
  }
}
