/**
 * @fileoverview Storage keys: the current prefix, the keys of earlier builds newest first, and
 * which stored blob wins.
 */
import { LEGACY_STORAGE_PREFIXES, STORAGE_PREFIX } from '@/constants/brand';
import { findStored, legacyStorageKeys, storageKey } from './storage-keys';

describe('storageKey', () => {
  it('puts the current prefix in front of the name', () => {
    expect(STORAGE_PREFIX).toBe('wakeypop:');
    expect(storageKey('data:v1')).toBe('wakeypop:data:v1');
  });
});

describe('legacyStorageKeys', () => {
  it('lists the keys of earlier builds, newest first', () => {
    expect(LEGACY_STORAGE_PREFIXES).toEqual(['alarmscallywag:', 'evilalarm:']);
    expect(legacyStorageKeys('data:v1')).toEqual(['alarmscallywag:data:v1', 'evilalarm:data:v1']);
  });

  it('never lists the current key', () => {
    expect(legacyStorageKeys('session:v1')).not.toContain(storageKey('session:v1'));
  });
});

describe('findStored', () => {
  const key = storageKey('data:v1');
  const [newer, older] = legacyStorageKeys('data:v1');

  it('is null when nothing is stored', () => {
    expect(
      findStored([
        [key, null],
        [newer, null],
        [older, null],
      ]),
    ).toBeNull();
    expect(findStored([])).toBeNull();
  });

  it('takes the current key first, with nothing to move', () => {
    expect(
      findStored([
        [key, 'current'],
        [newer, 'newer'],
        [older, 'older'],
      ]),
    ).toEqual({ value: 'current', legacyKey: null });
  });

  it('takes the newest legacy blob when the current key is empty, and says where it was', () => {
    expect(
      findStored([
        [key, null],
        [newer, 'newer'],
        [older, 'older'],
      ]),
    ).toEqual({ value: 'newer', legacyKey: newer });
  });

  it('falls back to the oldest prefix', () => {
    expect(
      findStored([
        [key, null],
        [newer, null],
        [older, 'older'],
      ]),
    ).toEqual({ value: 'older', legacyKey: older });
  });

  it('counts an empty string as stored', () => {
    expect(findStored([[key, '']])).toEqual({ value: '', legacyKey: null });
  });
});
