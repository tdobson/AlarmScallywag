/**
 * @fileoverview The repeat days in the alarm editor: "Repeat" with a summary of the days chosen
 * ("Weekdays", "Once"), and the seven days of the week as round toggles in the locale's order,
 * as in the Samsung and Google clock apps. No day chosen means the alarm rings once.
 */
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple, useTheme } from 'react-native-paper';
import { repeatSummary, toggleDay, weekdayLetter, weekdayName, weekOrder } from '@/core/alarm/days';
import type { Weekday } from '@/types/alarm.types';

export interface RepeatDayPickerProps {
  days: readonly Weekday[];
  /** The first day of the week in the phone's locale. */
  firstDay: Weekday;
  onChange: (days: Weekday[]) => void;
}

interface DayToggleProps {
  day: Weekday;
  chosen: boolean;
  onPress: () => void;
}

/** 40 px circles in a 44 px target, as Material asks of a touch target. */
const CIRCLE = 40;
const TARGET = 44;
/** Seven targets with a little air between them. */
const DAYS_MAX_WIDTH = 7 * TARGET + 6 * 16;

function DayToggle({ day, chosen, onPress }: DayToggleProps) {
  const { colors } = useTheme();
  const circle = chosen
    ? { backgroundColor: colors.primary, borderColor: colors.primary }
    : { backgroundColor: 'transparent', borderColor: colors.outline };
  return (
    <TouchableRipple
      onPress={onPress}
      borderless
      style={styles.target}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: chosen }}
      aria-checked={chosen}
      accessibilityLabel={weekdayName(day)}
      testID={`repeat-day-${day}`}
    >
      <View style={[styles.circle, circle]}>
        <Text
          variant="labelLarge"
          style={{ color: chosen ? colors.onPrimary : colors.onSurface }}
          importantForAccessibility="no"
        >
          {weekdayLetter(day)}
        </Text>
      </View>
    </TouchableRipple>
  );
}

export function RepeatDayPicker({ days, firstDay, onChange }: RepeatDayPickerProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={styles.heading}>
        <Text variant="titleMedium">Repeat</Text>
        <Text
          variant="bodyMedium"
          style={{ color: colors.onSurfaceVariant }}
          testID="repeat-summary"
          accessibilityLiveRegion="polite"
        >
          {repeatSummary(days, firstDay)}
        </Text>
      </View>
      <View style={styles.days} accessibilityRole="none">
        {weekOrder(firstDay).map((day) => (
          <DayToggle
            key={day}
            day={day}
            chosen={days.includes(day)}
            onPress={() => onChange(toggleDay(days, day))}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 16, paddingVertical: 8, gap: 12 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  // Spread across a phone, but kept together on a wide window.
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    width: '100%',
    maxWidth: DAYS_MAX_WIDTH,
    alignSelf: 'center',
  },
  target: {
    width: TARGET,
    height: TARGET,
    borderRadius: TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
