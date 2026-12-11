/**
 * @fileoverview "Previous alarms" (legacy/maemo/src/alarmhistory.cpp): favourites and the most
 * used times. Tapping a time sets the alarm Home shows (the first one) to it, switches it on and
 * goes back to Home; a long press (or a right click in a browser) offers Remove. That alarm's time
 * can be added to the favourites.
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
import type { HistoryItem } from '@/types/alarm.types';
import { HistoryGroup } from './history/HistoryGroup';
import { useFirstAlarm } from './use-first-alarm';

const HELP =
  Platform.OS === 'web'
    ? 'Click a time to set the alarm, right click or long press to remove it.'
    : 'Tap a time to set the alarm, long press to remove it.';

export default function HistoryScreen() {
  const navigation = useRootNavigation();
  const theme = useTheme();
  const { data, actions } = useAppState();
  const { alarm, pickFromHistory } = useFirstAlarm();
  const { history } = data;
  const addLabel = `Add ${timeKey(alarm.time)} to favourites`;

  const select = (item: HistoryItem) => {
    pickFromHistory(item.time);
    navigation.popTo('Home');
  };

  return (
    <ScreenScroll testID="history-screen">
      <View style={styles.header}>
        <Text variant="bodyMedium" style={[styles.help, { color: theme.colors.onSurfaceVariant }]}>
          {HELP}
        </Text>
        {isFavorite(history, alarm.time) ? null : (
          <Button
            mode="outlined"
            icon="star-outline"
            onPress={() => actions.addFavorite(alarm.time)}
            testID="add-favourite"
          >
            {addLabel}
          </Button>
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
