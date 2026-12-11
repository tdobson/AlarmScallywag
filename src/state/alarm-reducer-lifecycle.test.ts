/**
 * @fileoverview The alarm list part of the reducer, continued: a time from Previous alarms,
 * deleting an alarm, a ring that is over (a one-shot alarm switches off), and the check on launch.
 */

import { type AlarmAction, FINISH_SLACK_MS, reduceAlarms } from './alarm-reducer';
import {
  AT_EIGHT_THIRTY,
  AT_SEVEN,
  data,
  EIGHT_THIRTY,
  MINUTE,
  NOW,
  off,
  on,
  reduce,
  scheduled,
} from './alarm-reducer-test-utils';
import { STALE_ALARM_MS } from './alarm-schedule';

describe('setAlarmFromHistory', () => {
  it('sets the time and switches the alarm on', () => {
    const { data: next, effects } = reduce(data([off()]), {
      type: 'setAlarmFromHistory',
      id: 'a1',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({
      time: EIGHT_THIRTY,
      enabled: true,
      triggerAt: AT_EIGHT_THIRTY,
    });
    expect(next.history.used).toEqual({ '08:30': 1 });
    expect(effects.map((effect) => effect.type)).toEqual(['configure', 'schedule']);
  });

  it('on an alarm that is on, moves its count', () => {
    const { data: next } = reduce(data([on()], { '07:00': 1 }), {
      type: 'setAlarmFromHistory',
      id: 'a1',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(next.history.used).toEqual({ '08:30': 1 });
  });

  it('the time of a one-shot alarm whose ring was missed sets it again (setUIAlarm)', () => {
    const missed = on({ triggerAt: NOW - 5 * MINUTE, time: { hours: 5, minutes: 55 } });
    const { data: next } = reduce(data([missed], { '05:55': 4 }), {
      type: 'setAlarmFromHistory',
      id: 'a1',
      time: { hours: 5, minutes: 55 },
      now: NOW,
    });

    expect(next.alarms[0].triggerAt).toBe(new Date(2026, 2, 11, 5, 55).getTime());
    expect(next.history.used).toEqual({ '05:55': 4 });
  });

  it('keeps the repeat days', () => {
    const { data: next } = reduce(data([off({ repeatDays: [1] })]), {
      type: 'setAlarmFromHistory',
      id: 'a1',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({ repeatDays: [1], enabled: true, triggerAt: null });
  });

  it('ignores an impossible time', () => {
    const start = data([off()]);
    const action: AlarmAction = {
      type: 'setAlarmFromHistory',
      id: 'a1',
      time: { hours: 25, minutes: 0 },
      now: NOW,
    };

    expect(reduceAlarms(start, action).data).toBe(start);
  });
});

describe('deleteAlarm', () => {
  it('removes an alarm that is on, uncounts it and schedules the rest', () => {
    const other = off({ id: 'b' });
    const { data: next, effects } = reduce(data([on(), other], { '07:00': 1 }), {
      type: 'deleteAlarm',
      id: 'a1',
      now: NOW,
    });

    expect(next.alarms).toEqual([other]);
    expect(next.history.used).toEqual({});
    expect(scheduled(effects)).toEqual([]);
  });

  it('removes an alarm that is off without effects', () => {
    const { data: next, effects } = reduce(data([off()], { '07:00': 1 }), {
      type: 'deleteAlarm',
      id: 'a1',
      now: NOW,
    });

    expect(next.alarms).toEqual([]);
    expect(next.history.used).toEqual({ '07:00': 1 });
    expect(effects).toEqual([]);
  });

  it('does nothing for an unknown id', () => {
    const start = data([on()]);

    expect(reduceAlarms(start, { type: 'deleteAlarm', id: 'x', now: NOW }).data).toBe(start);
  });
});

describe('alarmFinished', () => {
  const afterRing = AT_SEVEN + 3 * MINUTE;

  it('turns the one-shot alarm that rang off, keeps its count and schedules the rest', () => {
    const daily = on({ id: 'daily', repeatDays: [0, 1, 2, 3, 4, 5, 6], triggerAt: null });
    const { data: next, effects } = reduce(data([on(), daily], { '07:00': 2 }), {
      type: 'alarmFinished',
      alarmId: 'a1',
      now: afterRing,
    });

    expect(next.alarms[0]).toMatchObject({ enabled: false, triggerAt: null });
    expect(next.alarms[1]).toBe(daily);
    expect(next.history.used).toEqual({ '07:00': 2 });
    expect(scheduled(effects)?.every((ring) => ring.alarmId === 'daily')).toBe(true);
  });

  it('leaves a repeating alarm on and hands over its next rings', () => {
    const daily = on({ repeatDays: [0, 1, 2, 3, 4, 5, 6], triggerAt: null });
    const start = data([daily]);
    const result = reduceAlarms(start, { type: 'alarmFinished', alarmId: 'a1', now: afterRing });

    expect(result.data).toBe(start);
    expect(scheduled(result.effects)?.[0].triggerAt).toBe(new Date(2026, 2, 11, 7, 0).getTime());
  });

  it('leaves the other one-shot alarms alone', () => {
    const later = on({ id: 'later', time: EIGHT_THIRTY, triggerAt: AT_EIGHT_THIRTY });
    const { data: next } = reduce(data([on(), later]), {
      type: 'alarmFinished',
      alarmId: 'a1',
      now: afterRing,
    });

    expect(next.alarms[1]).toBe(later);
  });

  it.each([
    ['a one-shot', on({ id: 'rang' })],
    ['a daily', on({ id: 'rang', repeatDays: [0, 1, 2, 3, 4, 5, 6], triggerAt: null })],
  ])(
    'turns off a one-shot due at the same minute as %s alarm that rang: one ring for both',
    (_, rang) => {
      const twin = on({ id: 'twin', module: 'normal' });
      const { data: next } = reduce(data([rang, twin]), {
        type: 'alarmFinished',
        alarmId: 'rang',
        now: afterRing,
      });

      expect(next.alarms[1]).toMatchObject({ id: 'twin', enabled: false, triggerAt: null });
    },
  );

  it('leaves an alarm that is still well in the future alone (not the one that rang)', () => {
    const start = data([on()]);
    const early = AT_SEVEN - FINISH_SLACK_MS - MINUTE;

    expect(reduceAlarms(start, { type: 'alarmFinished', alarmId: 'a1', now: early }).data).toBe(
      start,
    );
  });

  it('with no alarm id finishes every one-shot alarm that is due', () => {
    const due = on({ id: 'due' });
    const later = on({ id: 'later', time: EIGHT_THIRTY, triggerAt: AT_EIGHT_THIRTY });
    const { data: next } = reduce(data([due, later]), {
      type: 'alarmFinished',
      alarmId: null,
      now: afterRing,
    });

    expect(next.alarms.map((alarm) => alarm.enabled)).toEqual([false, true]);
  });
});

describe('reconcileAlarms', () => {
  const quiet = { activeAlarmIds: [] };

  it('keeps alarms that are as they should be and hands over the schedule', () => {
    const start = data([on(), off({ id: 'b' })]);
    const result = reduceAlarms(start, { type: 'reconcileAlarms', now: NOW, ...quiet });

    expect(result.data).toBe(start);
    expect(scheduled(result.effects)?.map((ring) => ring.alarmId)).toEqual(['a1']);
  });

  it('lets a one-shot alarm rung at its time in a new time zone go off when its ring ends', () => {
    // Its trigger is still 07:00 in the old zone, an hour later here; it rang at 07:00 here.
    const moved = on({ triggerAt: AT_SEVEN + 60 * MINUTE });
    const { data: next, effects } = reduce(
      data([moved]),
      { type: 'reconcileAlarms', now: AT_SEVEN + MINUTE / 2, activeAlarmIds: ['a1'] },
      { type: 'alarmFinished', alarmId: 'a1', now: AT_SEVEN + 2 * MINUTE },
    );

    expect(next.alarms[0]).toMatchObject({ enabled: false, triggerAt: null });
    expect(scheduled(effects)).toEqual([]);
  });

  it('switches off a one-shot alarm used or missed while away, keeping its count', () => {
    const later = AT_SEVEN + STALE_ALARM_MS + MINUTE;
    const { data: next, effects } = reduce(data([on()], { '07:00': 2 }), {
      type: 'reconcileAlarms',
      now: later,
      ...quiet,
    });

    expect(next.alarms[0]).toMatchObject({ enabled: false, triggerAt: null });
    expect(next.history.used).toEqual({ '07:00': 2 });
    expect(scheduled(effects)).toEqual([]);
  });
});
