/**
 * @fileoverview Previous times, called "Previous alarms" in the original
 * (legacy/maemo/src/alarmhistory.cpp): favourites and the most used times. Opened from the alarm
 * editor, tapping a time puts it on the alarm being edited and goes back to the editor (Save
 * stores it), and the editor's time can be added to the favourites. Without an editor open (a link
 * to /history), tapping a time adds an alarm at that time, switched on, and goes back to Home. A
 * long press (or a right click in a browser) offers Remove.
 *
 * Ported from EvilAlarm's src/alarmhistory.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Platform, StyleSheet, View } from 'react-native';
import { Button, Divider, Text, useTheme } from 'react-native-paper';
import { ScreenScroll } from '@/components/ui';
import { favoriteItems, frequentItems, isFavorite } from '@/core/alarm/history';
import { timeKey } from '@/core/alarm/time';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmTime, HistoryItem } from '@/types/alarm.types';
import { useAlarmDraft } from './alarm-editor/AlarmDraftProvider';
import { HistoryGroup } from './history/HistoryGroup';

const HELP =
  Platform.OS === 'web'
    ? 'Click a time to use it, right click or long press to remove it.'
    : 'Tap a time to use it, long press to remove it.';

interface AddFavouriteProps {
  time: AlarmTime;
  onAdd: (time: AlarmTime) => void;
}

function AddFavourite({ time, onAdd }: AddFavouriteProps) {
  // Paper wraps the label in its own Text.
  const label = `Add ${timeKey(time)} to favourites`;
  return (
    <Button mode="outlined" icon="star-outline" onPress={() => onAdd(time)} testID="add-favourite">
      {label}
    </Button>
  );
}

export default function HistoryScreen() {
  const navigation = useRootNavigation();
  const theme = useTheme();
  const { data, actions } = useAppState();
  const { draft, update } = useAlarmDraft();
  const { history } = data;

  const select = ({ time }: HistoryItem) => {
    if (draft !== null) {
      update({ time });
      navigation.goBack();
      return;
    }
    actions.addAlarm({ time, enabled: true });
    navigation.popTo('Home');
  };

  return (
    <ScreenScroll testID="history-screen">
      <View style={styles.header}>
        <Text variant="bodyMedium" style={[styles.help, { color: theme.colors.onSurfaceVariant }]}>
          {HELP}
        </Text>
        {draft === null || isFavorite(history, draft.time) ? null : (
          <AddFavourite time={draft.time} onAdd={actions.addFavorite} />
        )}
      </View>
      <HistoryGroup
        title="Favourites"
        list="favorites"
        items={favoriteItems(history)}
        emptyText="No favourites yet."
        onSelect={select}
        onRemove={(item) => actions.removeHistoryItem('favorites', item.key)}
      />
      <Divider />
      <HistoryGroup
        title="Frequently used"
        list="used"
        items={frequentItems(history)}
        emptyText="Alarm times you set show up here."
        onSelect={select}
        onRemove={(item) => actions.removeHistoryItem('used', item.key)}
      />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  help: { flexGrow: 1, flexShrink: 1, minWidth: 180 },
});
