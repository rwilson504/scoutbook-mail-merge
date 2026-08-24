import type { Capability, FieldId } from '../model/fields.js';
import { CAPABILITY_REQUIREMENTS, FIELD_IDS } from '../model/fields.js';
import type { FieldMapping } from '../model/run-summary.js';
import type { SourceReport } from '../model/source-report.js';
import type { ReportTypeDefinition } from '../reports/report-type.js';
import { normalizeHeader } from '../reports/report-type.js';

export interface MappingResult {
  mappings: FieldMapping[];
  byField: Partial<Record<FieldId, string>>;
  derivedFields: Set<FieldId>;
  disabledCapabilities: { capability: Capability; missingFieldIds: FieldId[] }[];
}

/**
 * A member name is the only universally required mapping (FR-002a). Everything else is
 * required only by the outputs or filters that depend on it, so an absent column disables
 * just those capabilities rather than the whole run (FR-002c).
 */
export function resolveMapping(
  report: SourceReport,
  definition: ReportTypeDefinition | null,
  manual: Partial<Record<FieldId, string>> = {},
): MappingResult {
  const columnByNormalized = new Map(report.columns.map((c) => [normalizeHeader(c), c]));
  const byField: Partial<Record<FieldId, string>> = {};
  const derivedFields = new Set<FieldId>(
    definition?.derived ? (Object.keys(definition.derived) as FieldId[]) : [],
  );

  const mappings: FieldMapping[] = FIELD_IDS.map((fieldId) => {
    const manualColumn = manual[fieldId];
    if (manualColumn && columnByNormalized.has(normalizeHeader(manualColumn))) {
      byField[fieldId] = columnByNormalized.get(normalizeHeader(manualColumn))!;
      return { fieldId, sourceColumn: byField[fieldId]!, origin: 'manual', requiredBy: requiredBy(fieldId) };
    }

    const expected = definition?.fieldMap[fieldId];
    if (expected) {
      const actual = columnByNormalized.get(normalizeHeader(expected));
      if (actual) {
        byField[fieldId] = actual;
        return { fieldId, sourceColumn: actual, origin: 'auto', requiredBy: requiredBy(fieldId) };
      }
    }

    if (derivedFields.has(fieldId)) {
      return { fieldId, sourceColumn: null, origin: 'derived', requiredBy: requiredBy(fieldId) };
    }

    return { fieldId, sourceColumn: null, origin: 'unmapped', requiredBy: requiredBy(fieldId) };
  });

  const resolved = (fieldId: FieldId) => byField[fieldId] !== undefined || derivedFields.has(fieldId);

  const disabledCapabilities = (Object.keys(CAPABILITY_REQUIREMENTS) as Capability[])
    .map((capability) => ({
      capability,
      missingFieldIds: CAPABILITY_REQUIREMENTS[capability].filter((f) => !resolved(f)),
    }))
    .filter((c) => c.missingFieldIds.length > 0);

  return { mappings, byField, derivedFields, disabledCapabilities };
}

function requiredBy(fieldId: FieldId): Capability[] {
  return (Object.keys(CAPABILITY_REQUIREMENTS) as Capability[]).filter((c) =>
    CAPABILITY_REQUIREMENTS[c].includes(fieldId),
  );
}

/** Members cannot be identified without a name, whatever else is missing (FR-002a). */
export function hasRequiredIdentity(result: MappingResult): boolean {
  return result.byField.firstName !== undefined || result.byField.lastName !== undefined;
}
