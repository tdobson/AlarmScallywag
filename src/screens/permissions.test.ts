/**
 * @fileoverview What Home warns about and what Settings lists, per platform.
 */
import type { PlatformCapabilities } from '@/types/platform.types';
import { alarmBlockers, permissionRows } from './permissions';

const ALL: PlatformCapabilities = {
  backgroundAlarms: true,
  exactAlarms: true,
  fullScreenIntent: true,
  notifications: true,
};
const WEB: PlatformCapabilities = { ...ALL, backgroundAlarms: false, notifications: false };

const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe('alarmBlockers', () => {
  it('says nothing before the first check or when everything is allowed', () => {
    expect(alarmBlockers(null, 'android', true)).toEqual([]);
    expect(alarmBlockers(ALL, 'android', true)).toEqual([]);
  });

  it('lists each missing Android permission with its fix', () => {
    const caps = { ...ALL, notifications: false, exactAlarms: false, fullScreenIntent: false };
    const blockers = alarmBlockers(caps, 'android', false);
    expect(ids(blockers)).toEqual(['notifications', 'exactAlarms', 'fullScreenIntent']);
    expect(blockers.map((blocker) => blocker.fix)).toEqual([
      { type: 'request' },
      { type: 'open', page: 'exactAlarm' },
      { type: 'open', page: 'fullScreenIntent' },
    ]);
  });

  it('on the web only speaks up while the alarm is on, first about keeping the tab open', () => {
    expect(alarmBlockers(WEB, 'web', false)).toEqual([]);
    const blockers = alarmBlockers(WEB, 'web', true);
    expect(ids(blockers)).toEqual(['keepOpen', 'notifications']);
    expect(blockers[0].fix).toBeNull();
    expect(blockers[0].message).toMatch(/Keep this tab open/);
  });
});

describe('permissionRows', () => {
  it('has no rows for the fallback platform or before the first check', () => {
    expect(permissionRows(ALL, 'fallback')).toEqual([]);
    expect(permissionRows(null, 'android')).toEqual([]);
  });

  it('opens the matching Android settings page for each row', () => {
    const rows = permissionRows({ ...ALL, exactAlarms: false }, 'android');
    expect(ids(rows)).toEqual(['notifications', 'exactAlarms', 'fullScreenIntent', 'app']);
    expect(rows.map((row) => row.granted)).toEqual([true, false, true, null]);
    expect(rows.map((row) => row.fix)).toEqual([
      { type: 'open', page: 'notifications' },
      { type: 'open', page: 'exactAlarm' },
      { type: 'open', page: 'fullScreenIntent' },
      { type: 'open', page: 'app' },
    ]);
  });

  it('asks for notifications on the web and explains the tab', () => {
    const rows = permissionRows(WEB, 'web');
    expect(ids(rows)).toEqual(['notifications', 'backgroundAlarms']);
    expect(rows[0].fix).toEqual({ type: 'request' });
    expect(rows[1].fix).toBeNull();
    expect(permissionRows(ALL, 'web')[0].fix).toBeNull();
  });
});
