import { describe, expect, it } from 'vitest';
import { normalizeName, splitFullName } from '../../src/core/normalize/names.js';
import { normalizePhone } from '../../src/core/normalize/phones.js';
import { normalizeDate } from '../../src/core/normalize/dates.js';
import { buildAddressBlock } from '../../src/core/normalize/address.js';

describe('names', () => {
  it.each([
    ['jane', 'Jane'],
    ['DOHERTY', 'Doherty'],
    ['JACOB', 'Jacob'],
    ['  mei-ling  ', 'Mei-Ling'],
    ["o'donnell", "O'Donnell"],
    ['ramirez-vega', 'Ramirez-Vega'],
    ['', ''],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });

  it('splits a comma-separated full name', () => {
    expect(splitFullName('SMITH, jane')).toEqual({ firstName: 'Jane', lastName: 'Smith' });
  });

  it('splits a space-separated full name', () => {
    expect(splitFullName('jane doherty')).toEqual({ firstName: 'Jane', lastName: 'Doherty' });
  });
});

describe('phones', () => {
  it.each([
    ['5551234567', '(555) 123-4567'],
    ['(555) 123-4567', '(555) 123-4567'],
    ['1-555-123-4567', '(555) 123-4567'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizePhone(input)).toEqual({ value: expected, parsed: true });
  });

  it('flags an unreadable phone without discarding it', () => {
    expect(normalizePhone('call the den leader')).toEqual({ value: 'call the den leader', parsed: false });
  });

  it('treats a blank phone as absent, not unreadable', () => {
    expect(normalizePhone('  ')).toEqual({ value: null, parsed: true });
  });
});

describe('dates', () => {
  it.each([
    ['3/14/2026', '2026-03-14'],
    ['2026-03-14', '2026-03-14'],
    ['03/14/26', '2026-03-14'],
    ['05/09/2026', '2026-05-09'],
  ])('normalizes %s to a single format', (input, expected) => {
    expect(normalizeDate(input)).toEqual({ value: expected, parsed: true });
  });

  it('flags an unreadable date without discarding it', () => {
    expect(normalizeDate('last spring')).toEqual({ value: 'last spring', parsed: false });
  });

  it('rejects an impossible month', () => {
    expect(normalizeDate('13/14/2026').parsed).toBe(false);
  });
});

describe('address block', () => {
  it('returns null when the report carries no address', () => {
    expect(buildAddressBlock({})).toBeNull();
  });

  it('assembles a printable block', () => {
    expect(buildAddressBlock({ street: '1 Scout Way', city: 'Springfield', state: 'VA', postalCode: '22150' }))
      .toEqual({
        lines: ['1 Scout Way', 'Springfield, VA 22150'],
        singleLine: '1 Scout Way, Springfield, VA 22150',
      });
  });
});
