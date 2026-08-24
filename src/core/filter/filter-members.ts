import type { MemberRecord } from '../model/member-record.js';

export type MemberTypeChoice = 'youth' | 'adult' | 'unknown';

export interface MemberFilter {
  /** Empty means no restriction, which is different from selecting nothing. */
  readonly memberTypes: readonly MemberTypeChoice[];
  readonly subgroups: readonly string[];
}

export const NO_FILTER: MemberFilter = { memberTypes: [], subgroups: [] };

/** Only offered when the loaded report actually carries the backing column (FR-019). */
export interface FilterOptions {
  readonly memberTypes: readonly MemberTypeChoice[];
  readonly subgroups: readonly string[];
  readonly memberTypeAvailable: boolean;
  readonly subgroupAvailable: boolean;
}

const NO_SUBGROUP = '(none)';

export function filterOptions(members: readonly MemberRecord[]): FilterOptions {
  const memberTypes = new Set<MemberTypeChoice>();
  const subgroups = new Set<string>();

  for (const member of members) {
    memberTypes.add(member.memberType);
    subgroups.add(member.subgroup ?? NO_SUBGROUP);
  }

  const knownTypes = [...memberTypes].filter((type) => type !== 'unknown');

  return {
    memberTypes: [...memberTypes].sort(),
    subgroups: [...subgroups].sort((a, b) => a.localeCompare(b)),
    // A report that marks nobody's type cannot be filtered by it (FR-019, T085).
    memberTypeAvailable: knownTypes.length > 0,
    subgroupAvailable: subgroups.size > 1 || !subgroups.has(NO_SUBGROUP),
  };
}

export function isFilterActive(filter: MemberFilter): boolean {
  return filter.memberTypes.length > 0 || filter.subgroups.length > 0;
}

export function filterMembers(
  members: readonly MemberRecord[],
  filter: MemberFilter,
): MemberRecord[] {
  return members.filter((member) => {
    if (filter.memberTypes.length > 0 && !filter.memberTypes.includes(member.memberType)) {
      return false;
    }
    if (
      filter.subgroups.length > 0 &&
      !filter.subgroups.includes(member.subgroup ?? NO_SUBGROUP)
    ) {
      return false;
    }
    return true;
  });
}

export interface FilterOutcome {
  readonly members: readonly MemberRecord[];
  /** Set when output must be refused, phrased so the leader can act on it (FR-021). */
  readonly refusal: string | null;
}

export function applyFilter(
  members: readonly MemberRecord[],
  filter: MemberFilter,
): FilterOutcome {
  const matched = filterMembers(members, filter);

  if (matched.length > 0) return { members: matched, refusal: null };

  if (members.length === 0) {
    return { members: matched, refusal: 'That report produced no member records to work with.' };
  }

  return {
    members: matched,
    refusal: `No members match the current filter, so there is nothing to produce. Widen the filter to include some of the ${members.length} members in this report.`,
  };
}

export { NO_SUBGROUP };
