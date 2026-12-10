/**
 * @fileoverview A titled group of history times ("Favourites", "Frequently used"), or a line
 * saying it is empty.
 */
import { StyleSheet, View } from 'react-native';
import { List, Text, useTheme } from 'react-native-paper';
import type { HistoryItem } from '@/types/alarm.types';
import { HistoryTimeButton, type HistoryTimeButtonProps } from './HistoryTimeButton';

export interface HistoryGroupProps extends Omit<HistoryTimeButtonProps, 'item'> {
  title: string;
  items: HistoryItem[];
  emptyText: string;
}

export function HistoryGroup({ title, items, emptyText, ...buttonProps }: HistoryGroupProps) {
  const theme = useTheme();
  return (
    <List.Section title={title}>
      {items.length === 0 ? (
        <Text variant="bodyMedium" style={[styles.empty, { color: theme.colors.onSurfaceVariant }]}>
          {emptyText}
        </Text>
      ) : (
        <View style={styles.grid}>
          {items.map((item) => (
            <HistoryTimeButton key={item.key} item={item} {...buttonProps} />
          ))}
        </View>
      )}
    </List.Section>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 16 },
  empty: { paddingHorizontal: 16 },
});
