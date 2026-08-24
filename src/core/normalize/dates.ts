export interface NormalizedDate {
  value: string | null;
  parsed: boolean;
}

const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const US = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/;

/**
 * A single export mixes `3/14/2026`, `2026-03-14`, and `03/14/26`. Everything is parsed by
 * pattern rather than by `Date` so results do not shift with the runner's locale or timezone
 * — determinism (FR-011) depends on that.
 */
export function normalizeDate(raw: string): NormalizedDate {
  const trimmed = raw.trim();
  if (trimmed === '') return { value: null, parsed: true };

  const iso = ISO.exec(trimmed);
  if (iso) return build(Number(iso[1]), Number(iso[2]), Number(iso[3]), trimmed);

  const us = US.exec(trimmed);
  if (us) {
    const year = us[3]!.length === 2 ? 2000 + Number(us[3]) : Number(us[3]);
    return build(year, Number(us[1]), Number(us[2]), trimmed);
  }

  return { value: trimmed, parsed: false };
}

function build(year: number, month: number, day: number, original: string): NormalizedDate {
  if (month < 1 || month > 12 || day < 1 || day > 31) return { value: original, parsed: false };
  const pad = (n: number) => String(n).padStart(2, '0');
  return { value: `${year}-${pad(month)}-${pad(day)}`, parsed: true };
}
