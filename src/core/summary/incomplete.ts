import type { FieldId } from '../model/fields.js';
import type { MemberRecord } from '../model/member-record.js';
import { cellValue } from '../filter/columns.js';
import { matchMemberField } from '../ooxml/match-placeholders.js';

export interface IncompleteRecord {
  memberKey: string;
  missingFieldIds: FieldId[];
}

/**
 * Which members would leave a placeholder blank, reported before the merge runs so a leader
 * can fix the source rather than discover it after printing (FR-018).
 */
export function findIncompleteRecords(
  members: readonly MemberRecord[],
  memberTagNames: string[],
): IncompleteRecord[] {
  const fields = memberTagNames
    .map(matchMemberField)
    .filter((f): f is FieldId => f !== null && f !== 'items');

  if (fields.length === 0) return [];

  const incomplete: IncompleteRecord[] = [];
  for (const member of members) {
    const missing = fields.filter((fieldId) => cellValue(member, fieldId).trim() === '');
    if (missing.length > 0) incomplete.push({ memberKey: member.key, missingFieldIds: missing });
  }

  return incomplete;
}
