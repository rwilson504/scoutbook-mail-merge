import type { FieldId } from '../model/fields.js';
import type { MemberRecord } from '../model/member-record.js';
import { cellValue, describeItem } from '../filter/columns.js';

/** The reserved names a template uses to repeat. Matched like any other placeholder. */
export const RECORD_BLOCK_TAG = 'members';
export const ITEM_LIST_TAG = 'items';

const MEMBER_FIELDS: Record<string, FieldId | 'items'> = {
  firstname: 'firstName',
  lastname: 'lastName',
  den: 'subgroup',
  subgroup: 'subgroup',
  membertype: 'memberType',
  email: 'email',
  phone: 'phone',
  mailingaddress: 'street',
  address: 'street',
  itemsearned: 'items',
  awards: 'items',
};

const ITEM_FIELDS = ['name', 'quantity', 'earneddate', 'itemtype', 'sku', 'price', 'label'] as const;

/** Matching ignores case, spaces, and underscores, so `{First Name}` and `{first_name}` agree. */
export function normalizePlaceholder(name: string): string {
  return name.trim().toLowerCase().replace(/[\s_]+/g, '');
}

export function isRecordBlockTag(name: string): boolean {
  return normalizePlaceholder(name) === RECORD_BLOCK_TAG;
}

export function isItemListTag(name: string): boolean {
  return normalizePlaceholder(name) === ITEM_LIST_TAG;
}

export function matchMemberField(name: string): FieldId | 'items' | null {
  return MEMBER_FIELDS[normalizePlaceholder(name)] ?? null;
}

export function matchItemField(name: string): string | null {
  const normalized = normalizePlaceholder(name);
  return (ITEM_FIELDS as readonly string[]).includes(normalized) ? normalized : null;
}

/** Values a template can bind: a member field, or the repeating item list. */
export type MemberTemplateData = Record<string, string | Record<string, string>[]>;

/**
 * Builds the data object for one member, keyed by the tag names this template actually uses,
 * so a template written as `{First Name}` and one written as `{firstname}` both resolve.
 */
export function memberData(
  member: MemberRecord,
  memberTagNames: string[],
  itemTagNames: string[],
): MemberTemplateData {
  const data: MemberTemplateData = {};

  for (const tag of memberTagNames) {
    const fieldId = matchMemberField(tag);
    if (fieldId) data[tag] = cellValue(member, fieldId);
  }

  data[ITEM_LIST_TAG] = member.items.map((item) => {
    const entry: Record<string, string> = {};
    for (const tag of itemTagNames) {
      switch (matchItemField(tag)) {
        case 'name':
          entry[tag] = item.name;
          break;
        case 'label':
          entry[tag] = describeItem(item);
          break;
        case 'quantity':
          entry[tag] = String(item.quantity);
          break;
        case 'earneddate':
          entry[tag] = item.earnedDate ?? '';
          break;
        case 'itemtype':
          entry[tag] = item.itemType ?? '';
          break;
        case 'sku':
          entry[tag] = item.sku ?? '';
          break;
        case 'price':
          entry[tag] = item.price ?? '';
          break;
      }
    }
    return entry;
  });

  return data;
}
