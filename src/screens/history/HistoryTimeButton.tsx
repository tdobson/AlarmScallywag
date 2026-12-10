/**
 * @fileoverview One time in "Previous alarms": a tap picks it, a long press opens a menu with
 * Remove (AlarmHistoryItem in the original). In a browser a right click (or the context menu key)
 * opens the same menu, since a long press with a mouse is not something people think to try.
 */
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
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

/** The DOM's contextmenu event, as far as it is used here. */
interface ContextMenuEvent {
  preventDefault: () => void;
}

/**
 * react-native-web passes onContextMenu through to the element, but React Native's types do not
 * know it, so it is added as a plain object on the web only.
 */
function contextMenuProps(open: () => void): object {
  if (Platform.OS !== 'web') {
    return {};
  }
  return {
    onContextMenu: (event: ContextMenuEvent) => {
      event.preventDefault();
      open();
    },
  };
}

const HINT =
  Platform.OS === 'web'
    ? 'Sets the alarm to this time. Right click or long press to remove it.'
    : 'Sets the alarm to this time. Long press to remove it.';

export function HistoryTimeButton({ item, list, onSelect, onRemove }: HistoryTimeButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  // As in HomeMenu: a Paper Menu that mounts closed runs a hide animation that steals focus and
  // can swallow an opening, so there is none until the first opening and a fresh one after that.
  const [opening, setOpening] = useState(0);
  const openMenu = () => {
    setOpening((count) => count + 1);
    setMenuOpen(true);
  };
  const testID = `history-${list}-${item.key}`;
  const button = (
    <View {...contextMenuProps(openMenu)}>
      <Button
        mode="contained-tonal"
        onPress={() => onSelect(item)}
        onLongPress={openMenu}
        delayLongPress={500}
        style={styles.button}
        contentStyle={styles.content}
        labelStyle={styles.label}
        accessibilityHint={HINT}
        accessibilityActions={ACTIONS}
        onAccessibilityAction={openMenu}
        testID={testID}
      >
        {item.key}
      </Button>
    </View>
  );
  if (opening === 0) {
    return button;
  }
  return (
    <Menu key={opening} visible={menuOpen} onDismiss={() => setMenuOpen(false)} anchor={button}>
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
