/**
 * @fileoverview Previous times, called "Previous alarms" in the original
 * (legacy/maemo/src/alarmhistory.cpp), as a Material list: favourites and the most used times.
 * Opened from the alarm editor, tapping a time puts it on the alarm being edited and goes back to
 * the editor (Save stores it), and the editor's time can be added to the favourites. Without an
 * editor open (a link to /history), tapping a time switches on the one-shot alarm already set for
 * that time, or adds one, and goes back to Home, so it rings the next time the clock shows it. The star on each row adds the time to the favourites
 * or takes it out; its menu (or a long press, or a right click in a browser) offers Remove.
 *
 * Ported from EvilAlarm's src/alarmhistory.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { StyleSheet, View } from 'react-native';
import { Divider, List } from 'react-native-paper';
import { alarmTimeText, useIs24HourClock } from '@/components/alarm-time';
import { listIcon, ScreenScroll, SectionNote } from '@/components/ui';
import { oneShotAtTime } from '@/core/alarm/alarms';
import { favoriteItems, frequentItems, isFavorite } from '@/core/alarm/history';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmTime, HistoryItem } from '@/types/alarm.types';
import { useAlarmDraft } from './alarm-editor/AlarmDraftProvider';
import { HistoryGroup, type HistoryRowHandlers } from './history/HistoryGroup';
import { pickText } from './history/history-text';

const addIcon = listIcon('star-plus-outline');

interface AddFavouriteProps {
  time: AlarmTime;
  uses24Hour: boolean;
  onAdd: (time: AlarmTime) => void;
}

function AddFavourite({ time, uses24Hour, onAdd }: AddFavouriteProps) {
  return (
    <List.Item
      title={`Add ${alarmTimeText(time, uses24Hour)} to favourites`}
      left={addIcon}
      onPress={() => onAdd(time)}
      accessibilityRole="button"
      testID="add-favourite"
    />
  );
}

export default function HistoryScreen() {
  const navigation = useRootNavigation();
  const { data, actions } = useAppState();
  const { draft, update } = useAlarmDraft();
  const uses24Hour = useIs24HourClock();
  const { history } = data;
  const text = pickText(draft !== null);

  const select = ({ time }: HistoryItem) => {
    if (draft !== null) {
      update({ time });
      navigation.goBack();
      return;
    }
    const existing = oneShotAtTime(data.alarms, time);
    if (existing === undefined) {
      actions.addAlarm({ time, enabled: true });
    } else if (!existing.enabled) {
      actions.setAlarmEnabled(existing.id, true);
    }
    navigation.popTo('Home');
  };
  const rowHandlers = (list: 'used' | 'favorites'): HistoryRowHandlers => ({
    hint: text.hint,
    onSelect: select,
    onRemove: (item) => actions.removeHistoryItem(list, item.key),
    onToggleFavourite: (item) =>
      isFavorite(history, item.time)
        ? actions.removeHistoryItem('favorites', item.key)
        : actions.addFavorite(item.time),
  });
  const group = { history, uses24Hour };

  return (
    <ScreenScroll testID="history-screen">
      <View style={styles.help}>
        <SectionNote text={text.help} testID="history-help" />
      </View>
      <HistoryGroup
        title="Favourites"
        list="favorites"
        items={favoriteItems(history)}
        emptyText="No favourites yet. Tap the star by a time to add it."
        handlers={rowHandlers('favorites')}
        {...group}
      >
        {draft === null || isFavorite(history, draft.time) ? null : (
          <AddFavourite time={draft.time} uses24Hour={uses24Hour} onAdd={actions.addFavorite} />
        )}
      </HistoryGroup>
      <Divider />
      <HistoryGroup
        title="Frequently used"
        list="used"
        items={frequentItems(history)}
        emptyText="Alarm times you set show up here."
        handlers={rowHandlers('used')}
        {...group}
      />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  help: { paddingTop: 16 },
});
