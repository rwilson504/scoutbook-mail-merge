/** Word font families resolved to a substitute with the same character widths (R13). */

export type FontStyle = 'regular' | 'bold' | 'italic' | 'boldItalic';

/** Standard-14 fonts cost nothing to embed; Carlito ships as an asset. */
export type FontSource = 'standard' | 'carlito';

export interface ResolvedFont {
  /** Family key the renderer asks for, independent of pdf-lib's naming. */
  readonly family: 'helvetica' | 'times' | 'courier' | 'carlito';
  readonly source: FontSource;
  readonly style: FontStyle;
}

/** The family each substitute replaces, keyed by normalized Word family name. */
const FAMILY_MAP: Readonly<Record<string, ResolvedFont['family']>> = {
  calibri: 'carlito',
  carlito: 'carlito',
  arial: 'helvetica',
  helvetica: 'helvetica',
  'arial narrow': 'helvetica',
  'liberation sans': 'helvetica',
  'times new roman': 'times',
  times: 'times',
  georgia: 'times',
  'liberation serif': 'times',
  'courier new': 'courier',
  courier: 'courier',
  consolas: 'courier',
  'liberation mono': 'courier',
};

const SOURCE_OF: Readonly<Record<ResolvedFont['family'], FontSource>> = {
  helvetica: 'standard',
  times: 'standard',
  courier: 'standard',
  carlito: 'carlito',
};

/** Families with no metric-compatible substitute fall back to whichever is closest in shape. */
const NEAREST_BY_SHAPE: readonly (readonly [RegExp, ResolvedFont['family']])[] = [
  [/mono|code|consol|courier|typewriter/, 'courier'],
  [/serif|roman|garamond|georgia|book|minion|cambria|palatino/, 'times'],
];

export function styleOf(bold: boolean, italic: boolean): FontStyle {
  if (bold && italic) return 'boldItalic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'regular';
}

function normalizeFamily(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Word families we do not map are reported so the leader knows the line breaks moved (FR-016b);
 * `substituted` is false only when the substitute is metric-compatible with what Word used.
 */
export function resolveFont(
  familyName: string,
  style: FontStyle,
): { font: ResolvedFont; substituted: boolean } {
  const normalized = normalizeFamily(familyName);
  const mapped = FAMILY_MAP[normalized];

  if (mapped) {
    return { font: { family: mapped, source: SOURCE_OF[mapped], style }, substituted: false };
  }

  const nearest = NEAREST_BY_SHAPE.find(([pattern]) => pattern.test(normalized))?.[1] ?? 'helvetica';
  return { font: { family: nearest, source: SOURCE_OF[nearest], style }, substituted: true };
}

/** Carlito covers what the standard-14 fonts cannot, so text outside WinAnsi moves to it. */
export function fontForText(
  familyName: string,
  style: FontStyle,
  text: string,
): { font: ResolvedFont; substituted: boolean; reason?: 'family' | 'characters' } {
  const resolved = resolveFont(familyName, style);

  if (resolved.font.source === 'standard' && !isWinAnsiEncodable(text)) {
    return {
      font: { family: 'carlito', source: 'carlito', style },
      substituted: true,
      reason: 'characters',
    };
  }

  return resolved.substituted ? { ...resolved, reason: 'family' } : resolved;
}

const WINANSI_EXTRA = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152,
  0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a,
  0x0153, 0x017e, 0x0178,
]);

export function isWinAnsiEncodable(text: string): boolean {
  for (const char of text) {
    const code = char.codePointAt(0)!;
    const encodable = code === 0x0a || code === 0x0d || (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) || WINANSI_EXTRA.has(code);
    if (!encodable) return false;
  }
  return true;
}

/**
 * Blocks the embedded substitute actually covers, measured against Carlito rather than assumed:
 * Latin Extended-A and Extended-B are complete, Latin Extended Additional (which is what Vietnamese
 * needs) is 247/256, Greek 127/144, and Cyrillic 254/256.
 */
const COVERED_RANGES: readonly (readonly [number, number])[] = [
  [0x0000, 0x024f],
  [0x0370, 0x03ff],
  [0x0400, 0x04ff],
  [0x1e00, 0x1eff],
];

/** Characters no available font can draw, reported rather than silently drawn as a blank box. */
export function unrenderableCharacters(text: string): string[] {
  const found = new Set<string>();

  for (const char of text) {
    const code = char.codePointAt(0)!;
    const covered =
      COVERED_RANGES.some(([lo, hi]) => code >= lo && code <= hi) || WINANSI_EXTRA.has(code);
    if (!covered) found.add(char);
  }

  return [...found].sort();
}
