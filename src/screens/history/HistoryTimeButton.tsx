/**
 * @fileoverview One time in "Previous alarms": a tap picks it, a long press opens a menu with
 * Remove (AlarmHistoryItem in the original).
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Menu } from 'react-native-paper';
import type { HistoryItem } from '@/types/alarm.types';

export interface HistoryTimeButtonProps {
  item: HistoryItem;
  /** Which list it is in, for test IDs. */
  list: 'used' | 'favorites';
  onSelect: (item: HistoryItem) => void;
  onRemove: (item: HistoryItem) => void;
}

const ACTIONS = [{ name: 'longpress', label: 'Remove' }];

export function HistoryTimeButton({ item, list, onSelect, onRemove }: HistoryTimeButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const testID = `history-${list}-${item.key}`;
  return (
    <Menu
      visible={menuOpen}
      onDismiss={() => setMenuOpen(false)}
      anchor={
        <Button
          mode="contained-tonal"
          onPress={() => onSelect(item)}
          onLongPress={() => setMenuOpen(true)}
          delayLongPress={500}
          style={styles.button}
          contentStyle={styles.content}
          labelStyle={styles.label}
          accessibilityHint="Sets the alarm to this time. Long press to remove it."
          accessibilityActions={ACTIONS}
          onAccessibilityAction={() => setMenuOpen(true)}
          testID={testID}
        >
          {item.key}
        </Button>
      }
    >
      <Menu.Item
        leadingIcon="delete-outline"
        title="Remove"
        onPress={() => {
          setMenuOpen(false);
          onRemove(item);
        }}
        testID={`${testID}-remove`}
      />
    </Menu>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 96 },
  content: { height: 52 },
  label: { fontSize: 20, lineHeight: 26, fontVariant: ['tabular-nums'] },
});
