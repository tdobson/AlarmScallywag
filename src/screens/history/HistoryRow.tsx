/**
 * @fileoverview One time in Previous times as a Material list row (AlarmHistoryItem in the
 * original): the time and how often it was used, and a tap picks it. At its end a star adds it to
 * the favourites or takes it out again, and a menu button offers Remove, as do a long press on the
 * row and, in a browser, a right click (or the context menu key), since a long press with a mouse
 * is not something people think to try.
 */
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { IconButton, Menu, useTheme } from 'react-native-paper';
import { ListItem } from '@/components/ui';
import type { HistoryItem } from '@/types/alarm.types';
import { usedText } from './history-text';

export interface HistoryRowProps {
  item: HistoryItem;
  /** Which list it is in, for test IDs and for Remove. */
  list: 'used' | 'favorites';
  /** The time as this phone writes it: "07:30" or "7:30 AM". */
  timeText: string;
  /** How many times it was switched on (0 for a favourite never used). */
  used: number;
  favourite: boolean;
  /** What a tap does, for screen readers. */
  hint: string;
  onSelect: (item: HistoryItem) => void;
  onRemove: (item: HistoryItem) => void;
  onToggleFavourite: (item: HistoryItem) => void;
}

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

/**
 * As in HomeMenu: a Paper Menu that mounts closed runs a hide animation that steals focus and can
 * swallow an opening, so there is none until the first opening and a fresh one after that.
 */
function useRowMenu() {
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  return {
    open,
    opening,
    show: () => {
      setOpening((count) => count + 1);
      setOpen(true);
    },
    hide: () => setOpen(false),
  };
}

export function HistoryRow({
  item,
  list,
  timeText,
  used,
  favourite,
  hint,
  onSelect,
  onRemove,
  onToggleFavourite,
}: HistoryRowProps) {
  const { colors, fonts } = useTheme();
  const menu = useRowMenu();
  const testID = `history-${list}-${item.key}`;
  const moreButton = (
    <IconButton
      icon="dots-vertical"
      size={24}
      style={styles.icon}
      onPress={menu.show}
      accessibilityLabel={`More options for ${timeText}`}
      testID={`${testID}-more`}
    />
  );
  return (
    <View style={styles.row} {...contextMenuProps(menu.show)}>
      <ListItem
        title={timeText}
        titleStyle={[fonts.titleLarge, styles.time]}
        description={usedText(used)}
        onPress={() => onSelect(item)}
        onLongPress={menu.show}
        delayLongPress={500}
        style={styles.main}
        accessibilityRole="button"
        accessibilityHint={hint}
        testID={testID}
      />
      <IconButton
        icon={favourite ? 'star' : 'star-outline'}
        iconColor={favourite ? colors.primary : colors.onSurfaceVariant}
        size={24}
        style={styles.icon}
        onPress={() => onToggleFavourite(item)}
        accessibilityLabel={
          favourite ? `Remove ${timeText} from favourites` : `Add ${timeText} to favourites`
        }
        testID={`${testID}-star`}
      />
      {menu.opening === 0 ? (
        moreButton
      ) : (
        <Menu
          key={menu.opening}
          visible={menu.open}
          onDismiss={menu.hide}
          anchorPosition="bottom"
          anchor={moreButton}
        >
          <Menu.Item
            leadingIcon="delete-outline"
            title="Remove"
            onPress={() => {
              menu.hide();
              onRemove(item);
            }}
            testID={`${testID}-remove`}
          />
        </Menu>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  main: { flex: 1, paddingRight: 0 },
  time: { fontVariant: ['tabular-nums'] },
  // A 48 x 48 touch target.
  icon: { margin: 0, width: 48, height: 48, borderRadius: 24 },
});
