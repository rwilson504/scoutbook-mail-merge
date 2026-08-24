import type { FieldId } from '../model/fields.js';
import type { MemberRecord } from '../model/member-record.js';

/** A passthrough column is keyed by its source header, kept distinct from canonical fields. */
export type ColumnId = FieldId | 'items' | `passthrough:${string}`;

export interface OutputColumn {
  fieldId: ColumnId;
  header: string;
}

const PASSTHROUGH = 'passthrough:';

const DEFAULT_ORDER: OutputColumn[] = [
  { fieldId: 'firstName', header: 'First Name' },
  { fieldId: 'lastName', header: 'Last Name' },
  { fieldId: 'subgroup', header: 'Den' },
  { fieldId: 'memberType', header: 'Member Type' },
  { fieldId: 'items', header: 'Items Earned' },
  { fieldId: 'email', header: 'Email' },
  { fieldId: 'phone', header: 'Phone' },
  { fieldId: 'street', header: 'Mailing Address' },
];

/** Only columns the loaded report can actually fill are offered by default. */
export function defaultColumns(members: readonly MemberRecord[]): OutputColumn[] {
  return DEFAULT_ORDER.filter((column) => members.some((m) => hasValue(m, column.fieldId)));
}

/** Every column a leader could choose, including passthrough columns the report carried (FR-010). */
export function availableColumns(members: readonly MemberRecord[]): OutputColumn[] {
  const passthrough = new Set<string>();
  for (const member of members) {
    for (const header of Object.keys(member.passthrough)) passthrough.add(header);
  }

  return [
    ...defaultColumns(members),
    ...[...passthrough]
      .sort((a, b) => a.localeCompare(b))
      .map((header) => ({ fieldId: `${PASSTHROUGH}${header}` as ColumnId, header })),
  ];
}

/**
 * Chosen columns are kept in the canonical order rather than the order they were ticked, so the
 * same selection always produces the same sheet (FR-011).
 */
export function selectedColumns(
  members: readonly MemberRecord[],
  chosen: readonly ColumnId[],
): OutputColumn[] {
  const wanted = new Set(chosen);
  return availableColumns(members).filter((column) => wanted.has(column.fieldId));
}

function passthroughHeader(fieldId: ColumnId): string | null {
  return fieldId.startsWith(PASSTHROUGH) ? fieldId.slice(PASSTHROUGH.length) : null;
}

function hasValue(member: MemberRecord, fieldId: ColumnId): boolean {
  const header = passthroughHeader(fieldId);
  if (header !== null) return (member.passthrough[header] ?? '') !== '';

  switch (fieldId) {
    case 'items':
      return member.items.length > 0;
    case 'firstName':
      return member.firstName !== '';
    case 'lastName':
      return member.lastName !== '';
    case 'subgroup':
      return member.subgroup !== null;
    case 'memberType':
      return member.memberType !== 'unknown';
    case 'email':
      return member.email !== null;
    case 'phone':
      return member.phone !== null;
    case 'street':
      return member.mailingAddress !== null;
    default:
      return false;
  }
}

/** `2 × Bobcat` only when the quantity exceeds one (FR-005d). */
export function describeItem(item: MemberRecord['items'][number]): string {
  return item.quantity > 1 ? `${item.quantity} × ${item.name}` : item.name;
}

export function cellValue(member: MemberRecord, fieldId: ColumnId): string {
  const header = passthroughHeader(fieldId);
  if (header !== null) return member.passthrough[header] ?? '';

  switch (fieldId) {
    case 'items':
      return member.items.map(describeItem).join('; ');
    case 'firstName':
      return member.firstName;
    case 'lastName':
      return member.lastName;
    case 'subgroup':
      return member.subgroup ?? '';
    case 'memberType':
      return member.memberType === 'unknown' ? '' : member.memberType;
    case 'email':
      return member.email ?? '';
    case 'phone':
      return member.phone ?? '';
    case 'street':
      return member.mailingAddress?.singleLine ?? '';
    default:
      return '';
  }
}
