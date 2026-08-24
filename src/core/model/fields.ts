export const FIELD_IDS = [
  'memberKey',
  'firstName',
  'lastName',
  'memberType',
  'subgroup',
  'subgroupType',
  'subgroupNumber',
  'street',
  'city',
  'state',
  'postalCode',
  'email',
  'phone',
  'itemName',
  'itemDate',
  'itemQuantity',
  'itemType',
  'itemSku',
  'itemPrice',
] as const;

export type FieldId = (typeof FIELD_IDS)[number];

export const CAPABILITIES = [
  'mailingAddressBlock',
  'memberTypeFilter',
  'subgroupFilter',
  'itemList',
] as const;

export type Capability = (typeof CAPABILITIES)[number];

/** Which fields a capability cannot work without. */
export const CAPABILITY_REQUIREMENTS: Record<Capability, FieldId[]> = {
  mailingAddressBlock: ['street', 'city', 'state', 'postalCode'],
  memberTypeFilter: ['memberType'],
  subgroupFilter: ['subgroup'],
  itemList: ['itemName'],
};

export type RecordFlagKind =
  | 'unparseable-phone'
  | 'unparseable-date'
  | 'missing-address'
  | 'field-conflict'
  | 'possible-duplicate';

/**
 * Carries no field value by design — FR-024 and SC-006 hold because there is nowhere to put one.
 */
export interface RecordFlag {
  kind: RecordFlagKind;
  fieldId: FieldId;
  sourceRowIndex: number;
}
