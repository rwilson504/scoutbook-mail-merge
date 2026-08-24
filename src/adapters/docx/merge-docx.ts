import { TemplateHandler } from 'easy-template-x';
import type { TemplateData } from 'easy-template-x';
import type { MemberRecord } from '../../core/model/member-record.js';
import { RECORD_BLOCK_TAG, memberData } from '../../core/ooxml/match-placeholders.js';
import { makeDeterministic } from '../archive/deterministic.js';
import type { TemplateInspection } from './inspect-template.js';
import { toBlobLike } from './inspect-template.js';

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * A record block fills successive blocks with successive members, so several cards land on one
 * sheet (FR-013c). Surplus blocks on the final sheet are left empty because the loop simply
 * runs out of data (FR-013e).
 */
export async function mergeCombined(
  inspection: TemplateInspection,
  members: readonly MemberRecord[],
): Promise<Uint8Array> {
  const handler = new TemplateHandler();
  const data = {
    [RECORD_BLOCK_TAG]: members.map((member) =>
      memberData(member, inspection.memberTagNames, inspection.itemTagNames),
    ),
  };

  const result = await handler.process(toBlobLike(inspection.bytes), data as TemplateData);
  return makeDeterministic(new Uint8Array(result));
}

/** One document per member, for per-member delivery and for templates with no record block. */
export async function mergeOne(
  inspection: TemplateInspection,
  member: MemberRecord,
): Promise<Uint8Array> {
  const handler = new TemplateHandler();
  const scoped = memberData(member, inspection.memberTagNames, inspection.itemTagNames);

  // A record-block template still repeats, so give it a single-member list to iterate.
  const data =
    inspection.layout === 'record-block' ? { ...scoped, [RECORD_BLOCK_TAG]: [scoped] } : scoped;

  const result = await handler.process(toBlobLike(inspection.bytes), data as TemplateData);
  return makeDeterministic(new Uint8Array(result));
}
