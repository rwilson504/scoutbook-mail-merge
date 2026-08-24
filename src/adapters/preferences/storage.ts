import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  parsePreferences,
  serializePreferences,
  type StoredPreferences,
} from './schema.js';

export interface PreferenceStore {
  readonly available: boolean;
  read(): StoredPreferences | null;
  write(preferences: StoredPreferences): void;
  clear(): void;
}

/**
 * Detected by trial write, never by checking that localStorage exists: the object is present but
 * throws on access in private browsing and storage-disabled profiles (FR-031).
 */
function detect(storage: Storage | undefined): boolean {
  if (!storage) return false;

  const probe = `${PREFERENCES_KEY}:probe`;
  try {
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function createPreferenceStore(storage: Storage | undefined = safeLocalStorage()): PreferenceStore {
  const available = detect(storage);

  return {
    available,

    read() {
      if (!available) return null;
      try {
        return parsePreferences(storage!.getItem(PREFERENCES_KEY));
      } catch {
        return null;
      }
    },

    write(preferences) {
      if (!available) return;
      try {
        storage!.setItem(PREFERENCES_KEY, serializePreferences(preferences));
      } catch {
        // A refusal to store is a normal condition, not something to surface (FR-031).
      }
    },

    clear() {
      if (!available) return;
      try {
        storage!.removeItem(PREFERENCES_KEY);
      } catch {
        // Nothing to report; the session already behaves as though nothing was stored.
      }
    },
  };
}

function safeLocalStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export { DEFAULT_PREFERENCES, PREFERENCES_KEY };
export type { StoredPreferences };
