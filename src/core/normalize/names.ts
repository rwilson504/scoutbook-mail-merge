/**
 * Real exports mix `jane`, `SMITH`, and `Jacob`, so casing is normalized before anything
 * compares or prints a name (FR-006).
 */
export function normalizeName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed === '') return '';

  return trimmed
    .split(' ')
    .map((word) => word.split('-').map(capitalizeSegment).join('-'))
    .join(' ');
}

function capitalizeSegment(segment: string): string {
  if (segment === '') return segment;

  const irish = /^(Mc|Mac|O')(.+)$/i.exec(segment);
  if (irish) return capitalizeWord(irish[1]!) + capitalizeWord(irish[2]!);

  return capitalizeWord(segment);
}

function capitalizeWord(word: string): string {
  if (word === '') return word;
  const first = word.charAt(0).toUpperCase();
  return first + word.slice(1).toLowerCase();
}

/** Splits `Doe, Jane` or `Jane Doe` when a report carries a single name column. */
export function splitFullName(raw: string): { firstName: string; lastName: string } {
  const trimmed = raw.trim();
  if (trimmed === '') return { firstName: '', lastName: '' };

  const comma = trimmed.indexOf(',');
  if (comma >= 0) {
    return {
      lastName: normalizeName(trimmed.slice(0, comma)),
      firstName: normalizeName(trimmed.slice(comma + 1)),
    };
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return { firstName: normalizeName(parts[0]!), lastName: '' };

  return {
    firstName: normalizeName(parts.slice(0, -1).join(' ')),
    lastName: normalizeName(parts[parts.length - 1]!),
  };
}
