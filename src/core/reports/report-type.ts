import type { FieldId } from '../model/fields.js';

export interface DerivedField {
  from: FieldId[];
  /** Substitution string such as '{subgroupType} Den {subgroupNumber}'. Never an expression. */
  format?: string;
}

export interface ReportTypeDefinition {
  id: string;
  displayName: string;
  signature: string[];
  grain: 'member' | 'item';
  fieldMap: Partial<Record<FieldId, string>>;
  derived?: Partial<Record<FieldId, DerivedField>>;
  /** Exact-match, case-insensitive source value -> display value. Unlisted values pass through. */
  valueAliases?: Partial<Record<FieldId, Record<string, string>>>;
  templateIds: string[];
}

/** Header matching ignores case, surrounding whitespace, and underscores. */
export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_]+/g, '');
}

/**
 * Exports abbreviate and pluralize den types (`aol`, `wolves`). Cub Scouting has a fixed,
 * well-known set of rank names, so they are mapped to the form a leader would write on a card.
 */
export function applyAlias(
  definition: ReportTypeDefinition | null,
  fieldId: FieldId,
  value: string,
): string {
  const aliases = definition?.valueAliases?.[fieldId];
  if (!aliases || value === '') return value;
  return aliases[value.trim().toLowerCase()] ?? value;
}
