import { describe, expect, it } from 'vitest';
import {
  applyFilter,
  filterMembers,
  filterOptions,
  isFilterActive,
  NO_FILTER,
  NO_SUBGROUP,
} from '../../src/core/filter/filter-members.js';
import { availableColumns, cellValue, selectedColumns } from '../../src/core/filter/columns.js';
import type { MemberRecord } from '../../src/core/model/member-record.js';

function member(overrides: Partial<MemberRecord>): MemberRecord {
  return {
    key: 'k',
    firstName: 'A',
    lastName: 'B',
    memberType: 'unknown',
    subgroup: null,
    mailingAddress: null,
    email: null,
    phone: null,
    items: [],
    passthrough: {},
    flags: [],
    sourceRowIndexes: [1],
    ...overrides,
  };
}

const roster: MemberRecord[] = [
  member({ key: '1', memberType: 'youth', subgroup: 'Wolf Den 1' }),
  member({ key: '2', memberType: 'youth', subgroup: 'Bear Den 2' }),
  member({ key: '3', memberType: 'adult', subgroup: 'Wolf Den 1' }),
  member({ key: '4', memberType: 'youth', subgroup: null }),
];

describe('filterOptions (T081, FR-019)', () => {
  it('offers each member type and subgroup the report actually contains', () => {
    const options = filterOptions(roster);

    expect(options.memberTypes).toEqual(['adult', 'youth']);
    expect(options.subgroups).toEqual([NO_SUBGROUP, 'Bear Den 2', 'Wolf Den 1']);
  });

  it('marks a filter unavailable when the report has no column behind it (T085)', () => {
    const unmarked = [member({ key: '1' }), member({ key: '2' })];
    const options = filterOptions(unmarked);

    expect(options.memberTypeAvailable).toBe(false);
    expect(options.subgroupAvailable).toBe(false);
  });

  it('marks both available when the report carries them', () => {
    const options = filterOptions(roster);

    expect(options.memberTypeAvailable).toBe(true);
    expect(options.subgroupAvailable).toBe(true);
  });
});

describe('filterMembers', () => {
  it('returns everyone when nothing is selected', () => {
    expect(filterMembers(roster, NO_FILTER)).toHaveLength(4);
    expect(isFilterActive(NO_FILTER)).toBe(false);
  });

  it('filters by member type', () => {
    const youth = filterMembers(roster, { memberTypes: ['youth'], subgroups: [] });

    expect(youth.map((m) => m.key)).toEqual(['1', '2', '4']);
  });

  it('filters by subgroup', () => {
    const den = filterMembers(roster, { memberTypes: [], subgroups: ['Wolf Den 1'] });

    expect(den.map((m) => m.key)).toEqual(['1', '3']);
  });

  it('combines both filters', () => {
    const both = filterMembers(roster, { memberTypes: ['youth'], subgroups: ['Wolf Den 1'] });

    expect(both.map((m) => m.key)).toEqual(['1']);
  });

  it('can select the members with no subgroup', () => {
    const none = filterMembers(roster, { memberTypes: [], subgroups: [NO_SUBGROUP] });

    expect(none.map((m) => m.key)).toEqual(['4']);
  });

  it('keeps source order', () => {
    const youth = filterMembers(roster, { memberTypes: ['youth'], subgroups: [] });

    expect(youth.map((m) => m.key)).toEqual(['1', '2', '4']);
  });
});

describe('applyFilter refuses an empty result (T082, FR-021)', () => {
  it('explains why and says how many members there are', () => {
    const outcome = applyFilter(roster, { memberTypes: ['adult'], subgroups: ['Bear Den 2'] });

    expect(outcome.members).toHaveLength(0);
    expect(outcome.refusal).toContain('No members match');
    expect(outcome.refusal).toContain('4 members');
  });

  it('says nothing when the filter matches somebody', () => {
    expect(applyFilter(roster, { memberTypes: ['youth'], subgroups: [] }).refusal).toBeNull();
  });

  it('distinguishes an empty report from an over-narrow filter', () => {
    expect(applyFilter([], NO_FILTER).refusal).toContain('no member records');
  });

  it('names no member in the refusal, only counts (FR-024)', () => {
    const outcome = applyFilter(roster, { memberTypes: ['adult'], subgroups: ['Bear Den 2'] });

    expect(outcome.refusal).not.toMatch(/Wolf Den 1|Bear Den 2|adult/);
  });
});

describe('column selection (T083, FR-020)', () => {
  const withExtras = [
    member({
      key: '1',
      memberType: 'youth',
      subgroup: 'Wolf Den 1',
      passthrough: { 'Unit Number': '123', Council: 'Example' },
    }),
  ];

  it('offers passthrough columns alongside canonical ones (FR-010)', () => {
    const headers = availableColumns(withExtras).map((c) => c.header);

    expect(headers).toContain('First Name');
    expect(headers).toContain('Council');
    expect(headers).toContain('Unit Number');
  });

  it('returns only the chosen columns', () => {
    const chosen = selectedColumns(withExtras, ['lastName', 'passthrough:Council']);

    expect(chosen.map((c) => c.header)).toEqual(['Last Name', 'Council']);
  });

  it('orders columns canonically regardless of the order they were chosen', () => {
    const one = selectedColumns(withExtras, ['passthrough:Council', 'firstName', 'subgroup']);
    const two = selectedColumns(withExtras, ['subgroup', 'passthrough:Council', 'firstName']);

    expect(one).toEqual(two);
    expect(one.map((c) => c.header)).toEqual(['First Name', 'Den', 'Council']);
  });

  it('reads a passthrough value without confusing it for a canonical field', () => {
    expect(cellValue(withExtras[0]!, 'passthrough:Unit Number')).toBe('123');
    expect(cellValue(withExtras[0]!, 'firstName')).toBe('A');
  });

  it('ignores a chosen column the report cannot fill', () => {
    expect(selectedColumns(withExtras, ['email'])).toEqual([]);
  });
});
