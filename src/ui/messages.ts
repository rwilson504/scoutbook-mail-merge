import type { RecordFlag } from '../core/model/fields.js';
import type { RunSummary } from '../core/model/run-summary.js';

/**
 * Every message identifies a problem by row position, never by field value (FR-024, SC-006).
 * There is deliberately no overload that accepts a cell value.
 */
export function describeFlag(flag: RecordFlag): string {
  const where = `row ${flag.sourceRowIndex + 1}`;
  switch (flag.kind) {
    case 'unparseable-phone':
      return `Could not read the phone number in ${where}; it was left as written.`;
    case 'unparseable-date':
      return `Could not read the date in ${where}; it was left as written.`;
    case 'missing-address':
      return `No mailing address in ${where}.`;
    case 'field-conflict':
      return `Rows for this member disagree on ${flag.fieldId}; neither value was chosen (see ${where}).`;
    case 'possible-duplicate':
      return `Two members may share this name and den, so their rows were combined. Check ${where}.`;
  }
}

export function describeRejection(reason: string, sourceRowIndex: number): string {
  const where = `row ${sourceRowIndex + 1}`;
  if (reason === 'no-member-key') return `No member could be identified in ${where}; the row was skipped.`;
  return `${where} was skipped.`;
}

export function describeSourceError(reason: string): string {
  switch (reason) {
    case 'empty-file':
      return 'That file is empty.';
    case 'no-header-row':
      return 'That file has no header row, so its columns cannot be identified.';
    case 'no-data-rows':
      return 'That file has a header row but no members in it.';
    case 'not-delimited':
      return 'That file could not be read as comma-separated data.';
    default:
      return 'That file could not be read.';
  }
}

/** The FR-001c error: what was expected, and what could not be placed. */
export function describeUnknownReport(expected: string[], unplaceable: string[]): string[] {
  const lines = ['This does not match any report the app knows.'];
  if (expected.length > 0) lines.push(`Expected to find columns such as: ${expected.join(', ')}.`);
  if (unplaceable.length > 0) lines.push(`Could not place these columns: ${unplaceable.join(', ')}.`);
  lines.push('Map the columns below, or pick a report type, to continue.');
  return lines;
}

export function describePartial(summary: RunSummary): string | null {
  if (summary.rejectedRows.length === 0) return null;
  return `${summary.rejectedRows.length} of ${summary.sourceRowCount} rows were skipped, so this output is partial.`;
}

/**
 * A dynamic import that never arrived rejects with a fetch/import error rather than anything the
 * leader's file caused, so blaming the file sends them hunting for a fault that is not there
 * (FR-024a). Returns null when the failure is not a download, leaving the caller's own message.
 */
export function describeLoadFailure(error: unknown): string | null {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const failedToArrive =
    /dynamically imported module|Importing a module script failed|Failed to fetch|NetworkError|ChunkLoadError/i.test(
      message,
    );

  return failedToArrive
    ? 'Part of the app could not be downloaded, so your connection may have dropped. Reload the page and try again — nothing you selected was sent anywhere.'
    : null;
}
