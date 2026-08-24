import { describe, expect, it } from 'vitest';
import {
  fontForText,
  isWinAnsiEncodable,
  resolveFont,
  styleOf,
  unrenderableCharacters,
} from '../../src/core/ooxml/font-map.js';

describe('styleOf', () => {
  it('names each combination of bold and italic', () => {
    expect(styleOf(false, false)).toBe('regular');
    expect(styleOf(true, false)).toBe('bold');
    expect(styleOf(false, true)).toBe('italic');
    expect(styleOf(true, true)).toBe('boldItalic');
  });
});

describe('resolveFont', () => {
  it('maps the documented families to metric-compatible substitutes without warning', () => {
    const cases: [string, string][] = [
      ['Calibri', 'carlito'],
      ['Arial', 'helvetica'],
      ['Helvetica', 'helvetica'],
      ['Times New Roman', 'times'],
      ['Courier New', 'courier'],
    ];

    for (const [word, family] of cases) {
      const { font, substituted } = resolveFont(word, 'regular');
      expect(font.family).toBe(family);
      expect(substituted).toBe(false);
    }
  });

  it('embeds only Calibri, taking the rest from the standard-14 set', () => {
    expect(resolveFont('Calibri', 'regular').font.source).toBe('carlito');
    expect(resolveFont('Arial', 'regular').font.source).toBe('standard');
    expect(resolveFont('Times New Roman', 'regular').font.source).toBe('standard');
    expect(resolveFont('Courier New', 'regular').font.source).toBe('standard');
  });

  it('ignores case and extra spacing in the family name', () => {
    expect(resolveFont('  TIMES   NEW ROMAN ', 'bold').font.family).toBe('times');
  });

  it('carries the requested style through', () => {
    expect(resolveFont('Calibri', 'boldItalic').font.style).toBe('boldItalic');
  });

  it('falls back by shape and reports the substitution (FR-016b)', () => {
    const serif = resolveFont('Adobe Garamond Pro', 'regular');
    expect(serif.font.family).toBe('times');
    expect(serif.substituted).toBe(true);

    const mono = resolveFont('Fira Code', 'regular');
    expect(mono.font.family).toBe('courier');
    expect(mono.substituted).toBe(true);

    const unknown = resolveFont('Comic Sans MS', 'regular');
    expect(unknown.font.family).toBe('helvetica');
    expect(unknown.substituted).toBe(true);
  });

  it('lands a serif it cannot recognize by name on the default, still warned', () => {
    const result = resolveFont('Baskerville Old Face', 'regular');

    expect(result.font.family).toBe('helvetica');
    expect(result.substituted).toBe(true);
  });
});

describe('isWinAnsiEncodable', () => {
  it('accepts the accented names a standard font can draw', () => {
    expect(isWinAnsiEncodable("Muñoz O'Brien Müller Ærø")).toBe(true);
    expect(isWinAnsiEncodable('curly “quotes” and an em—dash')).toBe(true);
  });

  it('rejects names that reach past Latin-1', () => {
    expect(isWinAnsiEncodable('Nguyễn')).toBe(false);
    expect(isWinAnsiEncodable('Łukasz')).toBe(false);
  });
});

describe('fontForText', () => {
  it('moves text a standard font cannot encode onto Carlito, and says why', () => {
    const result = fontForText('Times New Roman', 'regular', 'Łukasz');

    expect(result.font.family).toBe('carlito');
    expect(result.font.source).toBe('carlito');
    expect(result.substituted).toBe(true);
    expect(result.reason).toBe('characters');
  });

  it('keeps the style when it swaps the family', () => {
    expect(fontForText('Arial', 'bold', 'Łukasz').font.style).toBe('bold');
  });

  it('leaves Calibri alone, since Carlito already covers those characters', () => {
    const result = fontForText('Calibri', 'regular', 'Łukasz');

    expect(result.font.family).toBe('carlito');
    expect(result.substituted).toBe(false);
  });

  it('does not warn when the text stays inside what the standard font can draw', () => {
    const result = fontForText('Arial', 'regular', 'Muñoz');

    expect(result.font.family).toBe('helvetica');
    expect(result.substituted).toBe(false);
    expect(result.reason).toBeUndefined();
  });

  it('reports a family fallback separately from a character fallback', () => {
    expect(fontForText('Comic Sans MS', 'regular', 'plain').reason).toBe('family');
  });
});

describe('unrenderableCharacters', () => {
  it('finds nothing in the scripts the embedded font covers', () => {
    expect(unrenderableCharacters('Nguyễn Muñoz Łukasz Đặng Şahin Ελλάς Привет')).toEqual([]);
  });

  it('names characters no available font can draw, once each and in order', () => {
    expect(unrenderableCharacters('好 good 好 例')).toEqual(['例', '好']);
  });
});
