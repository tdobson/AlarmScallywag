/**
 * @fileoverview Tests for the alarm list data: checking stored alarms field by field, moving the
 * single alarm of data version 1 over, new alarms from a draft, ids, and which alarm type a ring
 * plays.
 */
import type { Alarm } from '@/types/alarm.types';
import {
  alarmFromDraft,
  defaultAlarms,
  FIRST_ALARM_ID,
  isValidAlarmId,
  MAX_LABEL_LENGTH,
  makeAlarmId,
  migrateSingleAlarm,
  moduleForRing,
  newAlarmTime,
  normalizeRepeatDays,
  oneShotAtTime,
  sanitizeAlarm,
  sanitizeAlarms,
  sanitizeLabel,
  sortByTimeOfDay,
} from './alarms';
import { alarmWith } from './test-utils';

const GARBAGE: unknown[] = [undefined, null, 0, 42, 'alarm', true, [], [1, 2], () => 1];
const TRIGGER = 1_773_126_000_000;

const VALID: Alarm = {
  id: 'abc',
  time: { hours: 6, minutes: 45 },
  enabled: true,
  repeatDays: [1, 2, 3],
  module: 'movement',
  label: 'Work',
  triggerAt: null,
};

describe('normalizeRepeatDays', () => {
  it('sorts the days and drops repeats', () => {
    expect(normalizeRepeatDays([5, 1, 3, 1, 0])).toEqual([0, 1, 3, 5]);
  });

  it('drops anything that is not a whole day number 0 to 6', () => {
    expect(normalizeRepeatDays([7, -1, 2.5, '3', null, 6, Number.NaN])).toEqual([6]);
  });

  it('is empty for anything that is not a list', () => {
    for (const input of [undefined, null, 3, 'mon', {}]) {
      expect(normalizeRepeatDays(input)).toEqual([]);
    }
  });
});

describe('sanitizeLabel', () => {
  it('keeps a short label and cuts a long one', () => {
    expect(sanitizeLabel('Gym')).toBe('Gym');
    expect(sanitizeLabel('x'.repeat(MAX_LABEL_LENGTH + 5))).toHaveLength(MAX_LABEL_LENGTH);
  });

  it('is empty for anything that is not text', () => {
    expect(sanitizeLabel(42)).toBe('');
    expect(sanitizeLabel(undefined)).toBe('');
  });
});

describe('isValidAlarmId', () => {
  it('accepts short non-empty text only', () => {
    expect(isValidAlarmId('a1')).toBe(true);
    expect(isValidAlarmId('')).toBe(false);
    expect(isValidAlarmId('x'.repeat(65))).toBe(false);
    expect(isValidAlarmId(7)).toBe(false);
  });
});

describe('sanitizeAlarm', () => {
  it('keeps a valid alarm as it is', () => {
    expect(sanitizeAlarm(VALID, 'blubbels')).toEqual(VALID);
  });

  it('drops anything that is not an alarm object', () => {
    for (const input of GARBAGE) {
      expect(sanitizeAlarm(input, 'blubbels')).toBeNull();
    }
  });

  it('drops an alarm without a usable id', () => {
    for (const id of [undefined, '', 12, 'x'.repeat(65)]) {
      expect(sanitizeAlarm({ ...VALID, id }, 'blubbels')).toBeNull();
    }
  });

  it('drops an alarm without a usable time', () => {
    const times: unknown[] = [
      undefined,
      'seven',
      { hours: 7 },
      { hours: '7', minutes: 0 },
      { hours: 24, minutes: 0 },
      { hours: 7, minutes: 60 },
      { hours: -1, minutes: 0 },
    ];
    for (const time of times) {
      expect(sanitizeAlarm({ ...VALID, time }, 'blubbels')).toBeNull();
    }
  });

  it('rounds the time to whole hours and minutes', () => {
    expect(sanitizeAlarm({ ...VALID, time: { hours: 6.6, minutes: 0.4 } }, 'normal')?.time).toEqual(
      { hours: 7, minutes: 0 },
    );
  });

  it('fills in the other fields: off, once, the fallback type, no label', () => {
    expect(sanitizeAlarm({ id: 'x', time: { hours: 7, minutes: 30 } }, 'normal')).toEqual({
      id: 'x',
      time: { hours: 7, minutes: 30 },
      enabled: false,
      repeatDays: [],
      module: 'normal',
      label: '',
      triggerAt: null,
    });
  });

  it('cleans the repeat days and the label', () => {
    const alarm = sanitizeAlarm({ ...VALID, repeatDays: [3, 3, 9, 1], label: 5 }, 'normal');

    expect(alarm?.repeatDays).toEqual([1, 3]);
    expect(alarm?.label).toBe('');
  });

  it('keeps a trigger time only for a one-shot alarm that is on, rounded', () => {
    const once = { ...VALID, repeatDays: [], triggerAt: TRIGGER + 0.4 };

    expect(sanitizeAlarm(once, 'normal')?.triggerAt).toBe(TRIGGER);
    expect(sanitizeAlarm({ ...once, enabled: false }, 'normal')?.triggerAt).toBeNull();
    expect(sanitizeAlarm({ ...once, repeatDays: [2] }, 'normal')?.triggerAt).toBeNull();
    for (const triggerAt of [-5, Number.NaN, Number.POSITIVE_INFINITY, '1000']) {
      expect(sanitizeAlarm({ ...once, triggerAt }, 'normal')?.triggerAt).toBeNull();
    }
  });
});

describe('sanitizeAlarms', () => {
  it('is empty for anything that is not a list', () => {
    for (const input of [undefined, null, {}, 'alarms', 3]) {
      expect(sanitizeAlarms(input, 'blubbels')).toEqual([]);
    }
  });

  it('drops the bad entries and keeps the order of the rest', () => {
    const second = { ...VALID, id: 'second' };

    expect(sanitizeAlarms([VALID, 'junk', { id: 'no time' }, second], 'blubbels')).toEqual([
      VALID,
      second,
    ]);
  });

  it('keeps the first alarm of each id', () => {
    const copy = { ...VALID, label: 'Copy' };

    expect(sanitizeAlarms([VALID, copy], 'blubbels')).toEqual([VALID]);
  });
});

describe('migrateSingleAlarm', () => {
  it('turns the one alarm of version 1 into a one-shot alarm of the old type', () => {
    const old = { time: { hours: 6, minutes: 15 }, enabled: true, triggerAt: TRIGGER };

    expect(migrateSingleAlarm(old, 'movement')).toEqual([
      {
        id: FIRST_ALARM_ID,
        time: { hours: 6, minutes: 15 },
        enabled: true,
        repeatDays: [],
        module: 'movement',
        label: '',
        triggerAt: TRIGGER,
      },
    ]);
  });

  it('keeps an alarm that was off switched off, without a trigger', () => {
    const old = { time: { hours: 6, minutes: 15 }, enabled: false, triggerAt: TRIGGER };

    expect(migrateSingleAlarm(old, 'normal')[0]).toMatchObject({ enabled: false, triggerAt: null });
  });

  it('falls back to 07:00 switched off, as version 1 did', () => {
    for (const input of GARBAGE) {
      expect(migrateSingleAlarm(input, 'normal')).toEqual(defaultAlarms('normal'));
    }
  });
});

describe('defaultAlarms', () => {
  it('is one 07:00 alarm, switched off, of the given type', () => {
    expect(defaultAlarms('blubbels')).toEqual([
      {
        id: FIRST_ALARM_ID,
        time: { hours: 7, minutes: 0 },
        enabled: false,
        repeatDays: [],
        module: 'blubbels',
        label: '',
        triggerAt: null,
      },
    ]);
  });
});

describe('alarmFromDraft', () => {
  it('makes an alarm that is on, once and of the fallback type', () => {
    expect(alarmFromDraft('n1', { time: { hours: 5, minutes: 50 } }, 'normal')).toEqual({
      id: 'n1',
      time: { hours: 5, minutes: 50 },
      enabled: true,
      repeatDays: [],
      module: 'normal',
      label: '',
      triggerAt: null,
    });
  });

  it('takes what the draft says, cleaned', () => {
    const alarm = alarmFromDraft(
      'n1',
      {
        time: { hours: 5, minutes: 50 },
        enabled: false,
        repeatDays: [6, 0, 6],
        module: 'movement',
        label: 'y'.repeat(99),
      },
      'normal',
    );

    expect(alarm).toMatchObject({ enabled: false, repeatDays: [0, 6], module: 'movement' });
    expect(alarm?.label).toHaveLength(MAX_LABEL_LENGTH);
  });

  it('is null for a bad id or time', () => {
    expect(alarmFromDraft('', { time: { hours: 5, minutes: 50 } }, 'normal')).toBeNull();
    expect(alarmFromDraft('n1', { time: { hours: 25, minutes: 0 } }, 'normal')).toBeNull();
  });
});

describe('makeAlarmId', () => {
  it('makes short ids of letters, digits and a dash', () => {
    const id = makeAlarmId(TRIGGER, 0.123456);

    expect(id).toMatch(/^[a-z0-9]+-[a-z0-9]+$/);
    expect(isValidAlarmId(id)).toBe(true);
  });

  it('makes different ids for different random numbers or times', () => {
    expect(makeAlarmId(TRIGGER, 0.1)).not.toBe(makeAlarmId(TRIGGER, 0.2));
    expect(makeAlarmId(TRIGGER, 0.1)).not.toBe(makeAlarmId(TRIGGER + 1, 0.1));
  });
});

describe('moduleForRing', () => {
  const alarms = [alarmWith({ id: 'a', module: 'movement' })];

  it('plays the type of the alarm that rang, as the list has it now', () => {
    expect(moduleForRing(alarms, { alarmId: 'a', module: 'normal' }, 'blubbels')).toBe('movement');
  });

  it('plays the type the ring was scheduled with when the alarm is gone', () => {
    expect(moduleForRing(alarms, { alarmId: 'gone', module: 'normal' }, 'blubbels')).toBe('normal');
  });

  it('plays the fallback when nothing is known', () => {
    expect(moduleForRing(alarms, { alarmId: null, module: null }, 'blubbels')).toBe('blubbels');
  });
});

describe('sortByTimeOfDay', () => {
  it('puts the alarms in the order of their time of day, whatever their days', () => {
    const late = alarmWith({ id: 'late', time: { hours: 22, minutes: 15 } });
    const early = alarmWith({ id: 'early', time: { hours: 5, minutes: 30 }, repeatDays: [6] });
    const midnight = alarmWith({ id: 'midnight', time: { hours: 0, minutes: 0 } });
    expect(sortByTimeOfDay([late, early, midnight]).map((alarm) => alarm.id)).toEqual([
      'midnight',
      'early',
      'late',
    ]);
  });

  it('keeps the list order of alarms at the same time, and leaves the list alone', () => {
    const list = [
      alarmWith({ id: 'b', time: { hours: 8, minutes: 0 } }),
      alarmWith({ id: 'a', time: { hours: 7, minutes: 0 } }),
      alarmWith({ id: 'c', time: { hours: 7, minutes: 0 } }),
    ];
    expect(sortByTimeOfDay(list).map((alarm) => alarm.id)).toEqual(['a', 'c', 'b']);
    expect(list.map((alarm) => alarm.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('newAlarmTime', () => {
  it('is the next whole hour', () => {
    expect(newAlarmTime(new Date(2026, 11, 10, 21, 54))).toEqual({ hours: 22, minutes: 0 });
    expect(newAlarmTime(new Date(2026, 11, 10, 6, 0))).toEqual({ hours: 7, minutes: 0 });
  });

  it('goes round to midnight late in the evening', () => {
    expect(newAlarmTime(new Date(2026, 11, 10, 23, 40))).toEqual({ hours: 0, minutes: 0 });
  });
});

describe('oneShotAtTime', () => {
  const at = (id: string, hours: number, minutes: number, enabled: boolean) =>
    alarmWith({ id, time: { hours, minutes }, enabled });

  it('finds the alarm set for a time of day', () => {
    const list = [at('a', 6, 45, false), at('b', 7, 30, false)];
    expect(oneShotAtTime(list, { hours: 7, minutes: 30 })?.id).toBe('b');
  });

  it('is undefined when no alarm has that time', () => {
    expect(oneShotAtTime([at('a', 6, 45, true)], { hours: 6, minutes: 46 })).toBeUndefined();
    expect(oneShotAtTime([], { hours: 6, minutes: 45 })).toBeUndefined();
  });

  it('prefers one that is on, then the first in the list', () => {
    const list = [at('off', 7, 0, false), at('on', 7, 0, true), at('later', 7, 0, true)];
    expect(oneShotAtTime(list, { hours: 7, minutes: 0 })?.id).toBe('on');
    const allOff = [at('first', 7, 0, false), at('second', 7, 0, false)];
    expect(oneShotAtTime(allOff, { hours: 7, minutes: 0 })?.id).toBe('first');
  });

  it('never picks a repeating alarm, which may not ring at the next such time', () => {
    const saturdays = alarmWith({ id: 'sat', time: { hours: 7, minutes: 0 }, repeatDays: [6] });
    expect(oneShotAtTime([saturdays], { hours: 7, minutes: 0 })).toBeUndefined();
    const once = at('once', 7, 0, false);
    expect(oneShotAtTime([saturdays, once], { hours: 7, minutes: 0 })?.id).toBe('once');
  });
});
