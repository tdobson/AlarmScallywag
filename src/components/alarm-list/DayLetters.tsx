/**
 * @fileoverview A repeating alarm's days on its card: the seven letters of the week in the
 * locale's order, the chosen days lit in the accent colour (plain white while the alarm is off).
 * Only drawn: the card reads out the summary ("Weekdays") instead.
 */
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { weekdayLetter, weekOrder } from '@/core/alarm/days';
import type { Weekday } from '@/types/alarm.types';

export interface DayLettersProps {
  days: readonly Weekday[];
  firstDay: Weekday;
  /** The alarm is on: the chosen days take the accent colour. */
  on: boolean;
  testID?: string;
}

export function DayLetters({ days, firstDay, on, testID }: DayLettersProps) {
  const { colors } = useTheme();
  const chosenColor = on ? colors.primary : colors.onSurface;
  return (
    <View
      style={styles.row}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={testID}
    >
      {weekOrder(firstDay).map((day) => {
        const chosen = days.includes(day);
        return (
          <Text
            key={day}
            variant="labelLarge"
            style={[
              styles.letter,
              chosen ? styles.chosen : null,
              { color: chosen ? chosenColor : colors.outline },
            ]}
          >
            {weekdayLetter(day)}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  letter: { minWidth: 10, textAlign: 'center' },
  chosen: { fontWeight: 'bold' },
});
