/**
 * @fileoverview The repeat days in the alarm editor: "Repeat" with a summary of the days chosen
 * ("Weekdays", "Once"), and the seven days of the week as round toggles in the locale's order,
 * as in the Samsung and Google clock apps, on one line however narrow the screen. No day chosen
 * means the alarm rings once.
 */
import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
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
  /** The width and height of its touch target. */
  size: number;
  onPress: () => void;
}

/** 40 px circles in a 44 px target, as Material asks of a touch target. */
const TARGET = 44;
const CIRCLE_INSET = 4;
/** Seven targets with a little air between them. */
const DAYS_MAX_WIDTH = 7 * TARGET + 6 * 16;

/**
 * The size of each day's target in a row `width` wide (null before it is measured): 44 px, or
 * smaller on a narrow screen (320 px), so the seven days always fit on one line.
 */
export function dayTargetSize(width: number | null): number {
  return width === null ? TARGET : Math.min(TARGET, Math.floor(width / 7));
}

function round(size: number) {
  return { width: size, height: size, borderRadius: size / 2 };
}

function DayToggle({ day, chosen, size, onPress }: DayToggleProps) {
  const { colors } = useTheme();
  const circle = chosen
    ? { backgroundColor: colors.primary, borderColor: colors.primary }
    : { backgroundColor: 'transparent', borderColor: colors.outline };
  return (
    <TouchableRipple
      onPress={onPress}
      borderless
      style={[styles.target, round(size)]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: chosen }}
      aria-checked={chosen}
      accessibilityLabel={weekdayName(day)}
      testID={`repeat-day-${day}`}
    >
      <View style={[styles.circle, round(size - CIRCLE_INSET), circle]}>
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
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const size = dayTargetSize(rowWidth);
  const onLayout = (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width);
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
      <View style={styles.days} accessibilityRole="none" onLayout={onLayout}>
        {weekOrder(firstDay).map((day) => (
          <DayToggle
            key={day}
            day={day}
            chosen={days.includes(day)}
            size={size}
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
  // Spread across a phone, but kept together on a wide window. Always one line.
  days: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: DAYS_MAX_WIDTH,
    alignSelf: 'center',
  },
  target: { alignItems: 'center', justifyContent: 'center' },
  circle: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
