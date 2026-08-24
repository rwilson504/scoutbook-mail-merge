import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  parsePreferences,
  serializePreferences,
  type StoredPreferences,
} from '../../src/adapters/preferences/schema.js';
import { createPreferenceStore } from '../../src/adapters/preferences/storage.js';
import { resolveStarter } from '../../src/templates/index.js';

const valid: StoredPreferences = {
  schemaVersion: 1,
  formats: ['docx', 'pdf'],
  granularity: 'per-member',
  lastTemplateId: 'purchase-order-award-card',
  includedColumns: ['firstName', 'lastName'],
};

/** Stands in for localStorage; the real one throws rather than returns in private browsing. */
function fakeStorage(options: { throws?: boolean } = {}): Storage {
  const map = new Map<string, string>();

  const guard = <T>(fn: () => T): T => {
    if (options.throws) throw new DOMException('storage is disabled', 'SecurityError');
    return fn();
  };

  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => guard(() => map.get(k) ?? null),
    setItem: (k, v) => guard(() => void map.set(k, v)),
    removeItem: (k) => guard(() => void map.delete(k)),
    clear: () => guard(() => map.clear()),
  } as Storage;
}

describe('the preferences schema (T088, FR-029)', () => {
  it('round-trips a valid object', () => {
    expect(parsePreferences(serializePreferences(valid))).toEqual(valid);
  });

  it('writes nothing but the allowlisted keys', () => {
    const written = JSON.parse(serializePreferences(valid));

    expect(Object.keys(written).sort()).toEqual([
      'formats',
      'granularity',
      'includedColumns',
      'lastTemplateId',
      'schemaVersion',
    ]);
  });

  it('drops a column that is not a canonical field id, since headers are report-derived', () => {
    const smuggled = { ...valid, includedColumns: ['firstName', 'passthrough:Council'] };
    const written = JSON.parse(serializePreferences(smuggled as StoredPreferences));

    expect(written.includedColumns).toEqual(['firstName']);
  });

  it('rejects rather than salvages anything malformed (FR-030)', () => {
    const bad: (string | null)[] = [
      null,
      'not json',
      '[]',
      '"a string"',
      JSON.stringify({ ...valid, schemaVersion: 2 }),
      JSON.stringify({ ...valid, formats: ['exe'] }),
      JSON.stringify({ ...valid, formats: [] }),
      JSON.stringify({ ...valid, granularity: 'sideways' }),
      JSON.stringify({ ...valid, includedColumns: ['Council'] }),
      JSON.stringify({ ...valid, lastTemplateId: 42 }),
      JSON.stringify({ ...valid, lastReportName: 'pack-roster.csv' }),
    ];

    for (const raw of bad) expect(parsePreferences(raw)).toBeNull();
  });

  it('rejects an object carrying a member name, whatever else is valid', () => {
    const leaked = JSON.stringify({ ...valid, lastMember: 'A Scout' });

    expect(parsePreferences(leaked)).toBeNull();
  });

  it('defaults to a spreadsheet and one combined document', () => {
    expect(DEFAULT_PREFERENCES.formats).toEqual(['xlsx']);
    expect(DEFAULT_PREFERENCES.granularity).toBe('combined');
    expect(DEFAULT_PREFERENCES.lastTemplateId).toBeNull();
  });
});

describe('the preference store (T089, FR-031)', () => {
  it('uses a single documented key', () => {
    const storage = fakeStorage();
    createPreferenceStore(storage).write(valid);

    expect(storage.length).toBe(1);
    expect(storage.key(0)).toBe(PREFERENCES_KEY);
  });

  it('reads back what it wrote', () => {
    const store = createPreferenceStore(fakeStorage());
    store.write(valid);

    expect(store.read()).toEqual(valid);
  });

  it('reports nothing stored before anything is written', () => {
    expect(createPreferenceStore(fakeStorage()).read()).toBeNull();
  });

  it('clears the key entirely', () => {
    const storage = fakeStorage();
    const store = createPreferenceStore(storage);
    store.write(valid);
    store.clear();

    expect(store.read()).toBeNull();
    expect(storage.length).toBe(0);
  });

  it('leaves no probe key behind after detecting availability', () => {
    const storage = fakeStorage();
    createPreferenceStore(storage);

    expect(storage.length).toBe(0);
  });

  it('works silently when storage throws on every call', () => {
    const store = createPreferenceStore(fakeStorage({ throws: true }));

    expect(store.available).toBe(false);
    expect(() => store.write(valid)).not.toThrow();
    expect(() => store.clear()).not.toThrow();
    expect(store.read()).toBeNull();
  });

  it('works when there is no storage object at all', () => {
    const store = createPreferenceStore(undefined);

    expect(store.available).toBe(false);
    expect(store.read()).toBeNull();
    expect(() => store.write(valid)).not.toThrow();
  });

  it('discards a stored object that a later version would not recognize', () => {
    const storage = fakeStorage();
    storage.setItem(PREFERENCES_KEY, JSON.stringify({ schemaVersion: 99 }));

    expect(createPreferenceStore(storage).read()).toBeNull();
  });
});

describe('a remembered template id that no longer resolves (T091)', () => {
  const reportType = 'advancement-item-purchase-order';

  it('uses the remembered starter when it still exists', () => {
    expect(resolveStarter('purchase-order-award-card', reportType)?.id).toBe(
      'purchase-order-award-card',
    );
  });

  it('falls back to the default rather than leaving nothing selected', () => {
    expect(resolveStarter('a-template-from-an-older-build', reportType)?.id).toBe(
      'purchase-order-award-card',
    );
  });

  it('falls back when nothing was remembered', () => {
    expect(resolveStarter(null, reportType)?.id).toBe('purchase-order-award-card');
  });

  it('offers nothing when the report has no starters, whatever was remembered', () => {
    expect(resolveStarter('purchase-order-award-card', 'some-other-report')).toBeUndefined();
    expect(resolveStarter('purchase-order-award-card', null)).toBeUndefined();
  });
});
