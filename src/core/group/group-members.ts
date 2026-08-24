import type { FieldId, RecordFlag } from '../model/fields.js';
import type { EarnedItem, MemberRecord, MemberType } from '../model/member-record.js';
import type { RowRejectionReason } from '../model/run-summary.js';
import type { RawRow, SourceReport } from '../model/source-report.js';
import type { MappingResult } from '../mapping/resolve-mapping.js';
import { deriveField, normalizeKey } from '../mapping/derive-fields.js';
import type { ReportTypeDefinition } from '../reports/report-type.js';
import { normalizeHeader } from '../reports/report-type.js';
import { buildAddressBlock } from '../normalize/address.js';
import { normalizeDate } from '../normalize/dates.js';
import { normalizeName } from '../normalize/names.js';
import { normalizePhone } from '../normalize/phones.js';

export interface GroupResult {
  members: MemberRecord[];
  rejectedRows: { sourceRowIndex: number; reason: RowRejectionReason }[];
}

const SINGLE_VALUED: FieldId[] = ['memberType', 'subgroup', 'email', 'phone'];

/**
 * Collapses source rows into one record per member (FR-005). A Purchase Order lists one row
 * per item, so a scout with four awards arrives as four rows and leaves as one record with
 * four items — which is what makes one card and one baggie per scout.
 */
export function groupMembers(
  report: SourceReport,
  definition: ReportTypeDefinition | null,
  mapping: MappingResult,
): GroupResult {
  const { byField, derivedFields } = mapping;
  const claimed = new Set(Object.values(byField).map((c) => normalizeHeader(c as string)));

  const order: string[] = [];
  const groups = new Map<string, MemberRecord>();
  const rejectedRows: GroupResult['rejectedRows'] = [];

  report.rows.forEach((row, sourceRowIndex) => {
    const firstName = normalizeName(read(row, byField.firstName));
    const lastName = normalizeName(read(row, byField.lastName));

    const rawKey = derivedFields.has('memberKey')
      ? deriveField('memberKey', row, byField, definition)
      : read(row, byField.memberKey) || `${firstName} ${lastName}`;

    const key = rawKey ? normalizeKey(rawKey) : '';
    if (key === '' || (firstName === '' && lastName === '')) {
      rejectedRows.push({ sourceRowIndex, reason: 'no-member-key' });
      return;
    }

    let member = groups.get(key);
    if (!member) {
      member = createMember(key, firstName, lastName, row, byField, definition, derivedFields);
      groups.set(key, member);
      order.push(key);
    }

    member.sourceRowIndexes.push(sourceRowIndex);
    mergeSingleValued(member, row, byField, definition, derivedFields, sourceRowIndex);
    collectPassthrough(member, row, claimed);

    const item = readItem(row, byField, sourceRowIndex, member.flags);
    if (item) member.items.push(item);
  });

  const members = order.map((key) => groups.get(key)!);
  members.forEach((member) => flagPossibleDuplicate(member, derivedFields.has('memberKey')));

  return { members, rejectedRows };
}

function createMember(
  key: string,
  firstName: string,
  lastName: string,
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  definition: ReportTypeDefinition | null,
  derivedFields: Set<FieldId>,
): MemberRecord {
  return {
    key,
    firstName,
    lastName,
    memberType: readMemberType(read(row, byField.memberType)),
    subgroup: readSubgroup(row, byField, definition, derivedFields),
    mailingAddress: buildAddressBlock({
      street: read(row, byField.street),
      city: read(row, byField.city),
      state: read(row, byField.state),
      postalCode: read(row, byField.postalCode),
    }),
    email: read(row, byField.email) || null,
    phone: normalizePhone(read(row, byField.phone)).value,
    items: [],
    passthrough: {},
    flags: [],
    sourceRowIndexes: [],
  };
}

function mergeSingleValued(
  member: MemberRecord,
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  definition: ReportTypeDefinition | null,
  derivedFields: Set<FieldId>,
  sourceRowIndex: number,
): void {
  const incoming: Partial<Record<FieldId, string | null>> = {
    memberType: read(row, byField.memberType) ? readMemberType(read(row, byField.memberType)) : null,
    subgroup: readSubgroup(row, byField, definition, derivedFields),
    email: read(row, byField.email) || null,
    phone: normalizePhone(read(row, byField.phone)).value,
  };

  for (const fieldId of SINGLE_VALUED) {
    const next = incoming[fieldId];
    if (next == null || next === '') continue;

    const current = member[fieldId as 'memberType' | 'subgroup' | 'email' | 'phone'];
    if (current == null || current === '' || current === 'unknown') {
      assignSingleValued(member, fieldId, next);
      continue;
    }
    // Neither value is silently chosen — the leader is told they disagree (FR-009a).
    if (current !== next) pushFlag(member.flags, 'field-conflict', fieldId, sourceRowIndex);
  }

  const phone = normalizePhone(read(row, byField.phone));
  if (!phone.parsed) pushFlag(member.flags, 'unparseable-phone', 'phone', sourceRowIndex);

  if (member.mailingAddress === null && byField.street !== undefined)
    pushFlag(member.flags, 'missing-address', 'street', sourceRowIndex);
}

function assignSingleValued(member: MemberRecord, fieldId: FieldId, value: string): void {
  if (fieldId === 'memberType') member.memberType = value as MemberType;
  else if (fieldId === 'subgroup') member.subgroup = value;
  else if (fieldId === 'email') member.email = value;
  else if (fieldId === 'phone') member.phone = value;
}

/** Columns no mapping claimed are preserved rather than dropped (FR-010). */
function collectPassthrough(member: MemberRecord, row: RawRow, claimed: Set<string>): void {
  for (const [column, value] of Object.entries(row)) {
    if (claimed.has(normalizeHeader(column))) continue;
    if (value === '') continue;
    if (member.passthrough[column] === undefined) member.passthrough[column] = value;
  }
}

function readItem(
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  sourceRowIndex: number,
  flags: RecordFlag[],
): EarnedItem | null {
  const name = read(row, byField.itemName);
  if (name === '') return null;

  const date = normalizeDate(read(row, byField.itemDate));
  if (!date.parsed) pushFlag(flags, 'unparseable-date', 'itemDate', sourceRowIndex);

  const rawQuantity = read(row, byField.itemQuantity);
  const parsedQuantity = Number.parseInt(rawQuantity, 10);

  return {
    name,
    quantity: Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1,
    earnedDate: date.value,
    itemType: read(row, byField.itemType) || null,
    sku: read(row, byField.itemSku) || null,
    price: read(row, byField.itemPrice) || null,
    sourceRowIndex,
  };
}

/**
 * With no member ID, two same-named scouts in one den are indistinguishable and must merge.
 * The signal that it may have happened is the same award appearing twice in one group.
 */
function flagPossibleDuplicate(member: MemberRecord, keyIsDerived: boolean): void {
  if (!keyIsDerived) return;

  const seen = new Set<string>();
  for (const item of member.items) {
    const label = item.name.toLowerCase();
    if (seen.has(label)) {
      pushFlag(member.flags, 'possible-duplicate', 'memberKey', item.sourceRowIndex);
      return;
    }
    seen.add(label);
  }
}

function readSubgroup(
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  definition: ReportTypeDefinition | null,
  derivedFields: Set<FieldId>,
): string | null {
  if (derivedFields.has('subgroup')) return deriveField('subgroup', row, byField, definition);
  return read(row, byField.subgroup) || null;
}

function readMemberType(raw: string): MemberType {
  const value = raw.trim().toLowerCase();
  if (value.startsWith('youth') || value.startsWith('scout')) return 'youth';
  if (value.startsWith('adult') || value.startsWith('leader')) return 'adult';
  return 'unknown';
}

function read(row: RawRow, column: string | undefined): string {
  if (!column) return '';
  return (row[column] ?? '').trim();
}

function pushFlag(
  flags: RecordFlag[],
  kind: RecordFlag['kind'],
  fieldId: FieldId,
  sourceRowIndex: number,
): void {
  if (flags.some((f) => f.kind === kind && f.fieldId === fieldId && f.sourceRowIndex === sourceRowIndex))
    return;
  flags.push({ kind, fieldId, sourceRowIndex });
}
