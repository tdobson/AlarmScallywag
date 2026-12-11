/**
 * @fileoverview A section of Previous times ("Favourites", "Frequently used"): a subheader, then
 * a row for each time, or a line saying it is empty, and any rows that follow (the editor's
 * "Add 07:30 to favourites").
 */
import type { ReactNode } from 'react';
import { List } from 'react-native-paper';
import { alarmTimeText } from '@/components/alarm-time';
import { SectionNote } from '@/components/ui';
import { isFavorite } from '@/core/alarm/history';
import type { AlarmHistory, HistoryItem } from '@/types/alarm.types';
import { HistoryRow, type HistoryRowProps } from './HistoryRow';
import { usedCount } from './history-text';

/** What every row of a section does. */
export type HistoryRowHandlers = Pick<
  HistoryRowProps,
  'hint' | 'onSelect' | 'onRemove' | 'onToggleFavourite'
>;

export interface HistoryGroupProps {
  title: string;
  list: HistoryRowProps['list'];
  items: HistoryItem[];
  emptyText: string;
  history: AlarmHistory;
  uses24Hour: boolean;
  handlers: HistoryRowHandlers;
  children?: ReactNode;
}

export function HistoryGroup({
  title,
  list,
  items,
  emptyText,
  history,
  uses24Hour,
  handlers,
  children,
}: HistoryGroupProps) {
  return (
    <List.Section title={title}>
      {items.length === 0 ? (
        <SectionNote text={emptyText} testID={`history-${list}-empty`} />
      ) : null}
      {items.map((item) => (
        <HistoryRow
          key={item.key}
          item={item}
          list={list}
          timeText={alarmTimeText(item.time, uses24Hour)}
          used={usedCount(history, item.key)}
          favourite={isFavorite(history, item.time)}
          {...handlers}
        />
      ))}
      {children}
    </List.Section>
  );
}
