import { at, attr, childrenNamed, type XmlElement } from '../xml.js';
import { type ListMarker, twipsToPoints } from './types.js';

export interface NumberingLevel {
  readonly format: string;
  /** Word's pattern, e.g. `%1.`, where `%1` is this level's counter. */
  readonly text: string;
  readonly start: number;
  readonly indentPt: number;
}

export interface NumberingDefinitions {
  /** `w:numId` to its levels, already resolved through the abstract definition. */
  readonly byNumId: ReadonlyMap<string, readonly NumberingLevel[]>;
}

export const NO_NUMBERING: NumberingDefinitions = { byNumId: new Map() };

/**
 * Kept to glyphs WinAnsi can encode, because a marker is drawn in the paragraph's own font and
 * that may be one of the standard-14 fonts, which would otherwise fail on it.
 */
const BULLET_GLYPHS: Readonly<Record<string, string>> = {
  '': '\u2022',
  o: 'o',
  '\uf0a7': '\u2022',
  '\uf0b7': '\u2022',
  '\uf06c': '\u2022',
};

function readLevels(abstract: XmlElement): NumberingLevel[] {
  const levels: NumberingLevel[] = [];

  for (const lvl of childrenNamed(abstract, 'w:lvl')) {
    const index = Number.parseInt(attr(lvl, 'w:ilvl') ?? '0', 10);
    const indent = at(lvl, 'w:pPr', 'w:ind');

    levels[Number.isFinite(index) ? index : levels.length] = {
      format: attr(at(lvl, 'w:numFmt'), 'w:val') ?? 'bullet',
      text: attr(at(lvl, 'w:lvlText'), 'w:val') ?? '',
      start: Number.parseInt(attr(at(lvl, 'w:start'), 'w:val') ?? '1', 10) || 1,
      indentPt: twipsToPoints(Number.parseFloat(attr(indent, 'w:left') ?? '0') || 0),
    };
  }

  return levels;
}

/** Reads `word/numbering.xml`; without it, list paragraphs still render but unmarked. */
export function parseNumbering(root: XmlElement): NumberingDefinitions {
  const abstracts = new Map<string, readonly NumberingLevel[]>();
  for (const abstract of childrenNamed(root, 'w:abstractNum')) {
    const id = attr(abstract, 'w:abstractNumId');
    if (id !== undefined) abstracts.set(id, readLevels(abstract));
  }

  const byNumId = new Map<string, readonly NumberingLevel[]>();
  for (const num of childrenNamed(root, 'w:num')) {
    const numId = attr(num, 'w:numId');
    const abstractId = attr(at(num, 'w:abstractNumId'), 'w:val');
    const levels = abstractId === undefined ? undefined : abstracts.get(abstractId);
    if (numId !== undefined && levels) byNumId.set(numId, levels);
  }

  return { byNumId };
}

export class NumberingState {
  private readonly counters = new Map<string, number>();

  constructor(private readonly definitions: NumberingDefinitions = NO_NUMBERING) {}

  levelsFor(numId: string): readonly NumberingLevel[] | undefined {
    return this.definitions.byNumId.get(numId);
  }

  /** Advancing a level restarts everything nested beneath it, as Word does. */
  next(numId: string, level: number, start: number): number {
    const key = `${numId}:${level}`;
    const value = (this.counters.get(key) ?? start - 1) + 1;
    this.counters.set(key, value);

    for (const existing of [...this.counters.keys()]) {
      const [id, depth] = existing.split(':');
      if (id === numId && Number(depth) > level) this.counters.delete(existing);
    }

    return value;
  }

  counterAt(numId: string, level: number, start: number): number {
    return this.counters.get(`${numId}:${level}`) ?? start;
  }
}

const ROMAN: readonly (readonly [number, string])[] = [
  [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
  [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
];

export function formatCounter(value: number, format: string): string {
  switch (format) {
    case 'decimalZero':
      return value < 10 ? `0${value}` : String(value);
    case 'lowerLetter':
    case 'upperLetter': {
      let out = '';
      let remaining = value;
      while (remaining > 0) {
        const index = (remaining - 1) % 26;
        out = String.fromCharCode(97 + index) + out;
        remaining = Math.floor((remaining - 1) / 26);
      }
      return format === 'upperLetter' ? out.toUpperCase() : out;
    }
    case 'lowerRoman':
    case 'upperRoman': {
      let out = '';
      let remaining = value;
      for (const [amount, numeral] of ROMAN) {
        while (remaining >= amount) {
          out += numeral;
          remaining -= amount;
        }
      }
      return format === 'upperRoman' ? out.toUpperCase() : out;
    }
    default:
      return String(value);
  }
}

/** Resolves `w:numPr` into the literal marker text drawn before the paragraph. */
export function markerFor(
  properties: XmlElement | undefined,
  state: NumberingState,
): { marker?: ListMarker } {
  const numbering = at(properties, 'w:numPr');
  const numId = attr(at(numbering, 'w:numId'), 'w:val');
  if (numId === undefined || numId === '0') return {};

  const level = Number.parseInt(attr(at(numbering, 'w:ilvl'), 'w:val') ?? '0', 10) || 0;
  const levels = state.levelsFor(numId);
  const definition = levels?.[level];

  if (!definition) return { marker: { text: '\u2022', indentPt: 18 * (level + 1) } };

  if (definition.format === 'bullet') {
    const glyph = BULLET_GLYPHS[definition.text] ?? definition.text ?? '\u2022';
    return { marker: { text: glyph, indentPt: definition.indentPt || 18 * (level + 1) } };
  }

  if (definition.format === 'none') return {};

  const value = state.next(numId, level, definition.start);
  const text = definition.text.replace(/%(\d)/g, (_match, digit: string) => {
    const referenced = Number(digit) - 1;
    if (referenced === level) return formatCounter(value, definition.format);

    const outer = levels?.[referenced];
    if (!outer) return '';
    return formatCounter(state.counterAt(numId, referenced, outer.start), outer.format);
  });

  return { marker: { text, indentPt: definition.indentPt || 18 * (level + 1) } };
}
