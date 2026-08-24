import { FIELD_IDS } from '../../core/model/fields.js';

export const PREFERENCES_KEY = 'scoutbook-mail-merge:preferences';

export type StoredFormat = 'xlsx' | 'docx' | 'pdf';
export type StoredGranularity = 'combined' | 'per-member';

export interface StoredPreferences {
  readonly schemaVersion: 1;
  readonly formats: readonly StoredFormat[];
  readonly granularity: StoredGranularity;
  /** A template shipped in the build, never anything from a loaded report. */
  readonly lastTemplateId: string | null;
  /** Canonical field ids only; source headers are report-derived and must not be stored. */
  readonly includedColumns: readonly string[];
}

export const DEFAULT_PREFERENCES: StoredPreferences = {
  schemaVersion: 1,
  formats: ['xlsx'],
  granularity: 'combined',
  lastTemplateId: null,
  includedColumns: [],
};

/** Exhaustive — a key outside this set means the stored object is not ours (FR-029). */
const ALLOWED_KEYS = new Set([
  'schemaVersion',
  'formats',
  'granularity',
  'lastTemplateId',
  'includedColumns',
]);

const FORMATS = new Set<StoredFormat>(['xlsx', 'docx', 'pdf']);
const GRANULARITIES = new Set<StoredGranularity>(['combined', 'per-member']);
const CANONICAL_FIELDS = new Set<string>([...FIELD_IDS, 'items']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Any failure discards the whole object rather than salvaging part of it (FR-030): a stored
 * shape we do not recognize is not something to trust field by field.
 */
export function parsePreferences(raw: string | null): StoredPreferences | null {
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;
  if (parsed['schemaVersion'] !== 1) return null;
  for (const key of Object.keys(parsed)) if (!ALLOWED_KEYS.has(key)) return null;

  const formats = parsed['formats'];
  if (
    !Array.isArray(formats) ||
    formats.length === 0 ||
    !formats.every((f): f is StoredFormat => typeof f === 'string' && FORMATS.has(f as StoredFormat))
  ) {
    return null;
  }

  const granularity = parsed['granularity'];
  if (typeof granularity !== 'string' || !GRANULARITIES.has(granularity as StoredGranularity)) {
    return null;
  }

  const lastTemplateId = parsed['lastTemplateId'];
  if (lastTemplateId !== null && typeof lastTemplateId !== 'string') return null;

  const includedColumns = parsed['includedColumns'];
  if (
    !Array.isArray(includedColumns) ||
    !includedColumns.every((c) => typeof c === 'string' && CANONICAL_FIELDS.has(c))
  ) {
    return null;
  }

  return {
    schemaVersion: 1,
    formats: [...new Set(formats)],
    granularity: granularity as StoredGranularity,
    lastTemplateId,
    includedColumns: [...new Set(includedColumns as string[])],
  };
}

/** Drops anything not on the allowlist before it can reach the device. */
export function serializePreferences(preferences: StoredPreferences): string {
  return JSON.stringify({
    schemaVersion: 1,
    formats: preferences.formats.filter((f) => FORMATS.has(f)),
    granularity: preferences.granularity,
    lastTemplateId: preferences.lastTemplateId,
    includedColumns: preferences.includedColumns.filter((c) => CANONICAL_FIELDS.has(c)),
  });
}
