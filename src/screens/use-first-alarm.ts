/**
 * @fileoverview The alarm the Home card, Previous alarms and the alarm type page show and edit:
 * the first alarm of the list. A stopgap until the alarm list screen: the data holds several
 * alarms, the current screens work on one. When the list is empty, a 07:00 alarm that is off
 * stands in, and the first change adds it.
 */
import { useAppState } from '@/state/AppStateProvider';
import type { Alarm, AlarmModuleId, AlarmTime } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type { AppActions } from '@/types/state.types';

/** Shown while there is no alarm at all. Its id belongs to no alarm. */
const PLACEHOLDER_ID = '';

export interface FirstAlarm {
  alarm: Alarm;
  setTime(time: AlarmTime): void;
  setEnabled(enabled: boolean): void;
  /** Its type, and the default type (new alarms, Test alarm), so the two stay alike. */
  setModule(module: AlarmModuleId): void;
  /** A time from Previous alarms: set it and switch the alarm on. */
  pickFromHistory(time: AlarmTime): void;
}

/** The first alarm, or a 07:00 alarm that is off (of the default type) when there is none. */
export function firstAlarmOf(data: AppData): Alarm {
  return (
    data.alarms[0] ?? {
      id: PLACEHOLDER_ID,
      time: { hours: 7, minutes: 0 },
      enabled: false,
      repeatDays: [],
      module: data.settings.defaultModule,
      label: '',
      triggerAt: null,
    }
  );
}

/** The edits, made on the first alarm, or on a new one when the list is empty. */
export function firstAlarmEdits(alarm: Alarm, actions: AppActions): Omit<FirstAlarm, 'alarm'> {
  const exists = alarm.id !== PLACEHOLDER_ID;
  const { time, module } = alarm;
  return {
    setTime: (next) =>
      exists
        ? actions.updateAlarm(alarm.id, { time: next })
        : actions.addAlarm({ time: next, enabled: false, module }),
    setEnabled: (enabled) =>
      exists
        ? actions.setAlarmEnabled(alarm.id, enabled)
        : actions.addAlarm({ time, enabled, module }),
    setModule: (next) => {
      if (exists) {
        actions.updateAlarm(alarm.id, { module: next });
      } else {
        actions.addAlarm({ time, enabled: false, module: next });
      }
      actions.updateSettings({ defaultModule: next });
    },
    pickFromHistory: (next) =>
      exists
        ? actions.setAlarmFromHistory(alarm.id, next)
        : actions.addAlarm({ time: next, enabled: true, module }),
  };
}

export function useFirstAlarm(): FirstAlarm {
  const { data, actions } = useAppState();
  const alarm = firstAlarmOf(data);
  return { alarm, ...firstAlarmEdits(alarm, actions) };
}
