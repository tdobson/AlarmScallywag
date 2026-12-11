/**
 * @fileoverview Where the editor's draft starts, and what Save stores.
 */
import { alarmWith } from '@/core/alarm/test-utils';
import type { Weekday } from '@/types/alarm.types';
import { draftOfNewAlarm, savedFields, startDraft } from './editor-draft';

const NOW = new Date(2026, 11, 10, 21, 54);

describe('startDraft', () => {
  const alarms = [
    alarmWith({ id: 'a', time: { hours: 6, minutes: 30 } }),
    alarmWith({ id: 'b', repeatDays: [1, 2], module: 'normal', label: 'Gym', enabled: false }),
  ];

  it('starts from the alarm being edited', () => {
    expect(startDraft(alarms, 'b', 'movement', NOW)).toEqual({
      alarmId: 'b',
      time: { hours: 7, minutes: 0 },
      repeatDays: [1, 2],
      module: 'normal',
      label: 'Gym',
    });
  });

  it('starts a new alarm at the next whole hour, once, of the default type', () => {
    expect(startDraft(alarms, undefined, 'movement', NOW)).toEqual({
      alarmId: null,
      time: { hours: 22, minutes: 0 },
      repeatDays: [],
      module: 'movement',
      label: '',
    });
  });

  it('starts a new alarm when the alarm is not in the list (a stale link)', () => {
    expect(startDraft(alarms, 'gone', 'blubbels', NOW).alarmId).toBeNull();
  });

  it('does not share arrays with the stored alarm', () => {
    const draft = startDraft(alarms, 'b', 'movement', NOW);
    expect(draft.repeatDays).not.toBe(alarms[1]?.repeatDays);
  });
});

describe('savedFields', () => {
  it('switches the alarm on and trims the label', () => {
    const monday: Weekday[] = [1];
    const draft = { ...draftOfNewAlarm('blubbels', NOW), label: '  Work  ', repeatDays: monday };
    expect(savedFields(draft)).toEqual({
      time: { hours: 22, minutes: 0 },
      repeatDays: [1],
      module: 'blubbels',
      label: 'Work',
      enabled: true,
    });
  });

  it('cuts a label that is too long', () => {
    const draft = { ...draftOfNewAlarm('blubbels', NOW), label: 'x'.repeat(60) };
    expect(savedFields(draft).label).toHaveLength(40);
  });
});
