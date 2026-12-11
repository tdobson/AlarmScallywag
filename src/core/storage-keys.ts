/**
 * @fileoverview The keys the app saves its data under, and where earlier builds kept the same
 * data. Pure: the storage services (src/services/storage.ts, alarm-platform-web-store.ts) do the
 * reading and moving.
 */
import { LEGACY_STORAGE_PREFIXES, STORAGE_PREFIX } from '@/constants/brand';

/** A stored blob and, when it was found under a key of an earlier build, that key. */
export interface FoundBlob {
  value: string;
  /** The key to move it from, or null when it is already under the current key. */
  legacyKey: string | null;
}

/** The current key of one blob, such as 'data:v1'. */
export function storageKey(name: string): string {
  return `${STORAGE_PREFIX}${name}`;
}

/** The keys earlier builds kept the same blob under, newest first. */
export function legacyStorageKeys(name: string): string[] {
  return LEGACY_STORAGE_PREFIXES.map((prefix) => `${prefix}${name}`);
}

/**
 * The blob to use, given [key, value] pairs for the current key and then the legacy keys newest
 * first (the order of [storageKey, ...legacyStorageKeys]). Null when none is stored.
 */
export function findStored(
  entries: readonly (readonly [string, string | null])[],
): FoundBlob | null {
  for (const [index, [key, value]] of entries.entries()) {
    if (value !== null) {
      return { value, legacyKey: index === 0 ? null : key };
    }
  }
  return null;
}
