import type { FieldId } from '../model/fields.js';
import type { MemberRecord } from '../model/member-record.js';

export interface OutputColumn {
  fieldId: FieldId | 'items';
  header: string;
}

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
export function defaultColumns(members: MemberRecord[]): OutputColumn[] {
  return DEFAULT_ORDER.filter((column) => members.some((m) => hasValue(m, column.fieldId)));
}

function hasValue(member: MemberRecord, fieldId: OutputColumn['fieldId']): boolean {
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

export function cellValue(member: MemberRecord, fieldId: OutputColumn['fieldId']): string {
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
