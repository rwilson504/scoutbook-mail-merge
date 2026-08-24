import type { FieldId } from '../model/fields.js';
import type { RawRow } from '../model/source-report.js';
import type { DerivedField, ReportTypeDefinition } from '../reports/report-type.js';
import { applyAlias } from '../reports/report-type.js';

/**
 * Composes fields the report splits across columns (FR-005c, FR-006a). The Purchase Order
 * has no member ID and splits the den into two columns, so both the grouping key and the
 * subgroup label are built here rather than read from a single column.
 */
export function deriveField(
  fieldId: FieldId,
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  definition: ReportTypeDefinition | null,
): string | null {
  const rule = definition?.derived?.[fieldId];
  if (!rule) return null;

  const values = collect(rule, row, byField, definition);
  if (values.every((v) => v === '')) return null;

  if (rule.format) {
    // A blank part would strand the literal text around it ("Unassigned Den "), so fall back
    // to joining what is present. Real exports leave the den number empty for unassigned scouts.
    if (values.some((v) => v === '')) return values.filter((v) => v !== '').join(' ');

    return rule.format
      .replace(/\{(\w+)\}/g, (_match, name: string) => aliased(name as FieldId, row, byField, definition))
      .replace(/\s+/g, ' ')
      .trim();
  }

  return values.join('\u0000');
}

/** Grouping keys compare case- and space-insensitively so `JACOB smith` and `Jacob Smith` are one member. */
export function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function collect(
  rule: DerivedField,
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  definition: ReportTypeDefinition | null,
): string[] {
  return rule.from.map((fieldId) => aliased(fieldId, row, byField, definition));
}

function valueOf(fieldId: FieldId, row: RawRow, byField: Partial<Record<FieldId, string>>): string {
  const column = byField[fieldId];
  if (!column) return '';
  return (row[column] ?? '').trim();
}

function aliased(
  fieldId: FieldId,
  row: RawRow,
  byField: Partial<Record<FieldId, string>>,
  definition: ReportTypeDefinition | null,
): string {
  return applyAlias(definition, fieldId, valueOf(fieldId, row, byField));
}
