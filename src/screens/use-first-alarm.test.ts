/**
 * @fileoverview The stopgap that lets the one-alarm screens edit the first alarm of the list, and
 * add one when the list is empty.
 */
import { defaultAppData } from '@/core/alarm/settings';
import { alarmWith } from '@/core/alarm/test-utils';
import { fakeAppState } from './test-utils';
import { firstAlarmEdits, firstAlarmOf } from './use-first-alarm';

const SIX = { hours: 6, minutes: 0 };

describe('firstAlarmOf', () => {
  it('is the first alarm of the list', () => {
    const second = alarmWith({ id: 'b' });
    expect(firstAlarmOf({ ...defaultAppData(), alarms: [alarmWith(), second] }).id).toBe('a1');
  });

  it('is a 07:00 alarm of the default type that is off when there is none', () => {
    const data = defaultAppData();
    const stand = firstAlarmOf({
      ...data,
      settings: { ...data.settings, defaultModule: 'normal' },
      alarms: [],
    });
    expect(stand).toMatchObject({
      time: { hours: 7, minutes: 0 },
      enabled: false,
      repeatDays: [],
      module: 'normal',
    });
  });
});

describe('firstAlarmEdits', () => {
  it('changes the first alarm', () => {
    const { actions } = fakeAppState();
    const edits = firstAlarmEdits(alarmWith(), actions);

    edits.setTime(SIX);
    edits.setEnabled(false);
    edits.setModule('movement');
    edits.pickFromHistory(SIX);

    expect(actions.updateAlarm).toHaveBeenCalledWith('a1', { time: SIX });
    expect(actions.setAlarmEnabled).toHaveBeenCalledWith('a1', false);
    expect(actions.updateAlarm).toHaveBeenCalledWith('a1', { module: 'movement' });
    expect(actions.updateSettings).toHaveBeenCalledWith({ defaultModule: 'movement' });
    expect(actions.setAlarmFromHistory).toHaveBeenCalledWith('a1', SIX);
    expect(actions.addAlarm).not.toHaveBeenCalled();
  });

  it('adds the alarm on the first change when the list is empty', () => {
    const { actions } = fakeAppState();
    const stand = firstAlarmOf({ ...defaultAppData(), alarms: [] });
    const edits = firstAlarmEdits(stand, actions);

    edits.setTime(SIX);
    edits.setEnabled(true);
    edits.setModule('normal');
    edits.pickFromHistory(SIX);

    expect(actions.addAlarm.mock.calls).toEqual([
      [{ time: SIX, enabled: false, module: 'blubbels' }],
      [{ time: { hours: 7, minutes: 0 }, enabled: true, module: 'blubbels' }],
      [{ time: { hours: 7, minutes: 0 }, enabled: false, module: 'normal' }],
      [{ time: SIX, enabled: true, module: 'blubbels' }],
    ]);
    expect(actions.updateSettings).toHaveBeenCalledWith({ defaultModule: 'normal' });
    expect(actions.updateAlarm).not.toHaveBeenCalled();
  });
});
