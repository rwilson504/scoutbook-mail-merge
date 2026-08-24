import type { RecordFlag } from './fields.js';

export interface AddressBlock {
  lines: string[];
  singleLine: string;
}

export interface EarnedItem {
  name: string;
  /** Defaults to 1 when the report has no quantity column (FR-005d). */
  quantity: number;
  earnedDate: string | null;
  itemType: string | null;
  sku: string | null;
  /** Carried verbatim; not interpreted or totalled (FR-005e). */
  price: string | null;
  sourceRowIndex: number;
}

export type MemberType = 'youth' | 'adult' | 'unknown';

export interface MemberRecord {
  key: string;
  firstName: string;
  lastName: string;
  memberType: MemberType;
  subgroup: string | null;
  mailingAddress: AddressBlock | null;
  email: string | null;
  phone: string | null;
  items: EarnedItem[];
  /** Source columns the mapping did not claim, preserved rather than dropped (FR-010). */
  passthrough: Record<string, string>;
  flags: RecordFlag[];
  /** Row positions only — never values (FR-024). */
  sourceRowIndexes: number[];
}
