/**
 * @fileoverview The alarm list part of the reducer: adding, switching and changing alarms with the
 * history counts of mainwindow.cpp, and the schedule each change hands to the platform.
 */
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import type { Weekday } from '@/types/alarm.types';
import { type AlarmAction, reduceAlarms } from './alarm-reducer';
import {
  AT_EIGHT_THIRTY,
  AT_SEVEN,
  data,
  EIGHT_THIRTY,
  NOW,
  off,
  on,
  RING_DEFAULTS,
  reduce,
  SEVEN,
  scheduled,
} from './alarm-reducer-test-utils';

describe('addAlarm', () => {
  it('adds an alarm that is on, counts its time and schedules it', () => {
    const { data: next, effects } = reduce(data([]), {
      type: 'addAlarm',
      id: 'new',
      draft: { time: EIGHT_THIRTY },
      now: NOW,
    });

    expect(next.alarms).toEqual([
      {
        id: 'new',
        time: EIGHT_THIRTY,
        enabled: true,
        repeatDays: [],
        module: DEFAULT_SETTINGS.defaultModule,
        label: '',
        triggerAt: AT_EIGHT_THIRTY,
      },
    ]);
    expect(next.history.used).toEqual({ '08:30': 1 });
    expect(effects).toEqual([
      { type: 'configure', options: RING_DEFAULTS },
      {
        type: 'schedule',
        rings: [
          {
            alarmId: 'new',
            triggerAt: AT_EIGHT_THIRTY,
            module: 'blubbels',
            repeating: false,
            label: '',
          },
        ],
      },
    ]);
  });

  it('adds a repeating alarm of its own type without a trigger of its own', () => {
    const { data: next, effects } = reduce(data([]), {
      type: 'addAlarm',
      id: 'weekday',
      draft: { time: SEVEN, repeatDays: [5, 1, 2, 3, 4], module: 'movement', label: 'Work' },
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({
      repeatDays: [1, 2, 3, 4, 5],
      module: 'movement',
      label: 'Work',
      triggerAt: null,
    });
    expect(scheduled(effects)?.[0]).toEqual({
      alarmId: 'weekday',
      triggerAt: AT_SEVEN,
      module: 'movement',
      repeating: true,
      label: 'Work',
    });
  });

  it('adds an alarm that is off without counting or scheduling', () => {
    const { data: next, effects } = reduce(data([]), {
      type: 'addAlarm',
      id: 'quiet',
      draft: { time: SEVEN, enabled: false },
      now: NOW,
    });

    expect(next.alarms).toHaveLength(1);
    expect(next.alarms[0]).toMatchObject({ enabled: false, triggerAt: null });
    expect(next.history.used).toEqual({});
    expect(effects).toEqual([]);
  });

  it('keeps the alarms in the order they were added', () => {
    const { data: next } = reduce(data([off({ id: 'first' })]), {
      type: 'addAlarm',
      id: 'second',
      draft: { time: SEVEN },
      now: NOW,
    });

    expect(next.alarms.map((alarm) => alarm.id)).toEqual(['first', 'second']);
  });

  it('ignores an id that is taken or empty, and a bad time', () => {
    const start = data([off({ id: 'a1' })]);
    const actions: AlarmAction[] = [
      { type: 'addAlarm', id: 'a1', draft: { time: SEVEN }, now: NOW },
      { type: 'addAlarm', id: '', draft: { time: SEVEN }, now: NOW },
      { type: 'addAlarm', id: 'b', draft: { time: { hours: 24, minutes: 0 } }, now: NOW },
    ];
    for (const action of actions) {
      expect(reduceAlarms(start, action)).toEqual({ data: start, effects: [] });
    }
  });
});

describe('setAlarmEnabled', () => {
  it('switching a one-shot alarm on sets its trigger, counts it and schedules it', () => {
    const { data: next, effects } = reduce(data([off()]), {
      type: 'setAlarmEnabled',
      id: 'a1',
      enabled: true,
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({ enabled: true, triggerAt: AT_SEVEN });
    expect(next.history.used).toEqual({ '07:00': 1 });
    expect(scheduled(effects)).toEqual([
      { alarmId: 'a1', triggerAt: AT_SEVEN, module: 'blubbels', repeating: false, label: '' },
    ]);
  });

  it('switching on after the time has passed today sets tomorrow', () => {
    const late = new Date(2026, 2, 10, 7, 0, 30).getTime();
    const { data: next } = reduce(data([off()]), {
      type: 'setAlarmEnabled',
      id: 'a1',
      enabled: true,
      now: late,
    });

    expect(next.alarms[0].triggerAt).toBe(new Date(2026, 2, 11, 7, 0).getTime());
  });

  it('switching off clears the trigger, uncounts the time and schedules the rest', () => {
    const other = on({ id: 'other', time: EIGHT_THIRTY, triggerAt: AT_EIGHT_THIRTY });
    const { data: next, effects } = reduce(data([on(), other], { '07:00': 3, '08:30': 1 }), {
      type: 'setAlarmEnabled',
      id: 'a1',
      enabled: false,
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({ enabled: false, triggerAt: null });
    expect(next.history.used).toEqual({ '07:00': 2, '08:30': 1 });
    expect(scheduled(effects)?.map((ring) => ring.alarmId)).toEqual(['other']);
  });

  it('on then off leaves history as it was', () => {
    const start = data([off()], { '07:00': 2 });
    const { data: next } = reduce(
      start,
      { type: 'setAlarmEnabled', id: 'a1', enabled: true, now: NOW },
      { type: 'setAlarmEnabled', id: 'a1', enabled: false, now: NOW },
    );

    expect(next.history).toEqual(start.history);
  });

  it('does nothing when the switch is already in that position, or the id is unknown', () => {
    const start = data([on(), off({ id: 'b' })], { '07:00': 1 });

    expect(
      reduceAlarms(start, { type: 'setAlarmEnabled', id: 'a1', enabled: true, now: NOW }),
    ).toEqual({ data: start, effects: [] });
    expect(
      reduceAlarms(start, { type: 'setAlarmEnabled', id: 'b', enabled: false, now: NOW }).data,
    ).toBe(start);
    expect(
      reduceAlarms(start, { type: 'setAlarmEnabled', id: 'x', enabled: true, now: NOW }).data,
    ).toBe(start);
  });

  it('several alarms can be on at once, each scheduled', () => {
    const start = data([off(), off({ id: 'b', time: EIGHT_THIRTY })]);
    const { data: next, effects } = reduce(
      start,
      { type: 'setAlarmEnabled', id: 'a1', enabled: true, now: NOW },
      { type: 'setAlarmEnabled', id: 'b', enabled: true, now: NOW },
    );

    expect(next.alarms.every((alarm) => alarm.enabled)).toBe(true);
    expect(scheduled(effects)?.map((ring) => [ring.alarmId, ring.triggerAt])).toEqual([
      ['a1', AT_SEVEN],
      ['b', AT_EIGHT_THIRTY],
    ]);
  });
});

describe('updateAlarm', () => {
  it('a new time while off is only stored', () => {
    const { data: next, effects } = reduce(data([off()]), {
      type: 'updateAlarm',
      id: 'a1',
      patch: { time: EIGHT_THIRTY },
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({ time: EIGHT_THIRTY, enabled: false, triggerAt: null });
    expect(next.history.used).toEqual({});
    expect(effects).toEqual([]);
  });

  it('a new time while on moves the history count and the trigger', () => {
    const { data: next, effects } = reduce(data([on()], { '07:00': 2 }), {
      type: 'updateAlarm',
      id: 'a1',
      patch: { time: EIGHT_THIRTY },
      now: NOW,
    });

    expect(next.alarms[0].triggerAt).toBe(AT_EIGHT_THIRTY);
    expect(next.history.used).toEqual({ '07:00': 1, '08:30': 1 });
    expect(scheduled(effects)?.[0].triggerAt).toBe(AT_EIGHT_THIRTY);
  });

  it('the same values again change nothing (setEvilAlarm returns early)', () => {
    const start = data([on()], { '07:00': 1 });
    const result = reduceAlarms(start, {
      type: 'updateAlarm',
      id: 'a1',
      patch: { time: { ...SEVEN }, enabled: true, repeatDays: [], label: '' },
      now: NOW,
    });

    expect(result).toEqual({ data: start, effects: [] });
  });

  it('repeat days make it repeating: no trigger of its own, scheduled on those days', () => {
    const { data: next, effects } = reduce(data([on()]), {
      type: 'updateAlarm',
      id: 'a1',
      patch: { repeatDays: [3, 3, 9] as unknown as Weekday[] },
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({ repeatDays: [3], triggerAt: null });
    // Tuesday today, so the next Wednesday is tomorrow.
    expect(scheduled(effects)?.[0]).toMatchObject({
      triggerAt: new Date(2026, 2, 11, 7, 0).getTime(),
      repeating: true,
    });
  });

  it('dropping the repeat days makes it one-shot again with its next time', () => {
    const { data: next } = reduce(data([on({ repeatDays: [3], triggerAt: null })]), {
      type: 'updateAlarm',
      id: 'a1',
      patch: { repeatDays: [] },
      now: NOW,
    });

    expect(next.alarms[0].triggerAt).toBe(AT_SEVEN);
  });

  it('a new type or label keeps the trigger and history and reschedules', () => {
    const { data: next, effects } = reduce(data([on()], { '07:00': 1 }), {
      type: 'updateAlarm',
      id: 'a1',
      patch: { module: 'normal', label: 'Up' },
      now: NOW,
    });

    expect(next.alarms[0]).toMatchObject({ module: 'normal', label: 'Up', triggerAt: AT_SEVEN });
    expect(next.history.used).toEqual({ '07:00': 1 });
    expect(scheduled(effects)?.[0].module).toBe('normal');
  });

  it.each([
    { hours: 24, minutes: 0 },
    { hours: -1, minutes: 0 },
    { hours: 7, minutes: 60 },
    { hours: 7.5, minutes: 0 },
    { hours: Number.NaN, minutes: 0 },
  ])('ignores an impossible time %p', (time) => {
    const start = data([on()]);

    expect(
      reduceAlarms(start, { type: 'updateAlarm', id: 'a1', patch: { time }, now: NOW }).data,
    ).toBe(start);
  });
});
