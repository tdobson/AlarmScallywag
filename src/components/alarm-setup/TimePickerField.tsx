/**
 * @fileoverview The big alarm time on the setup page. Tapping it opens the system time picker:
 * on Android the Material clock dialog (DateTimePickerAndroid, in the phone's 12 or 24 hour
 * format), on iOS the time wheels in a dialog. The web has its own file with the browser's time
 * input (TimePickerField.web.tsx).
 */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import type { AlarmTime } from '@/types/alarm.types';
import type { TimePickerFieldProps } from './alarm-setup.types';
import { BigTime } from './BigTime';
import { IosTimeDialog } from './IosTimeDialog';
import { alarmTimeLabel, dateAt, timeOf } from './time-format';

export type { TimePickerFieldProps } from './alarm-setup.types';

function sameTime(a: AlarmTime, b: AlarmTime): boolean {
  return a.hours === b.hours && a.minutes === b.minutes;
}

/** Closes an open Android dialog when the page goes away (an alarm starts ringing, say). */
function useDismissOnUnmount(): void {
  useEffect(
    () => () => {
      if (Platform.OS === 'android') {
        DateTimePickerAndroid.dismiss('time').catch(() => undefined);
      }
    },
    [],
  );
}

export function TimePickerField({
  time,
  uses24Hour,
  dimmed = false,
  onChange,
  testID = 'alarm-time',
}: TimePickerFieldProps) {
  const [iosOpen, setIosOpen] = useState(false);
  useDismissOnUnmount();

  const pick = (picked: AlarmTime) => {
    if (!sameTime(picked, time)) {
      onChange(picked);
    }
  };

  const open = () => {
    if (Platform.OS !== 'android') {
      setIosOpen(true);
      return;
    }
    DateTimePickerAndroid.open({
      mode: 'time',
      value: dateAt(time),
      is24Hour: uses24Hour,
      onValueChange: (_event, date) => pick(timeOf(date)),
    });
  };

  return (
    <>
      <TouchableRipple
        onPress={open}
        borderless
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={alarmTimeLabel(time, uses24Hour)}
        testID={testID}
      >
        <BigTime time={time} uses24Hour={uses24Hour} dimmed={dimmed} />
      </TouchableRipple>
      {Platform.OS === 'ios' ? (
        <IosTimeDialog
          visible={iosOpen}
          time={time}
          uses24Hour={uses24Hour}
          onCancel={() => setIosOpen(false)}
          onSet={(picked) => {
            setIosOpen(false);
            pick(picked);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 28, paddingHorizontal: 24, paddingVertical: 8 },
});
