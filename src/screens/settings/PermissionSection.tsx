/**
 * @fileoverview The Permissions section of Settings: a list row for each thing the alarm needs,
 * with its state at the end, and a tap that opens the matching settings page (or asks, on the
 * web).
 */
import { Divider, List, Text, useTheme } from 'react-native-paper';
import { ListItem, type ListSideProps, listIcon } from '@/components/ui';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { PermissionFix, PermissionRow } from '../permissions';

export interface PermissionSectionProps {
  rows: PermissionRow[];
  onFix: (fix: PermissionFix) => void;
}

const ICONS: Record<PermissionRow['id'], string> = {
  notifications: 'bell-outline',
  exactAlarms: 'alarm',
  fullScreenIntent: 'cellphone-screenshot',
  backgroundAlarms: 'tab',
  app: 'cog-outline',
};

/** Off with no way to turn it on: only the web's "Alarms with the tab closed". */
function unfixable(row: PermissionRow): boolean {
  return row.granted === false && row.fix === null;
}

function statusText(row: PermissionRow): string {
  if (row.granted === null) {
    return 'Open';
  }
  if (unfixable(row)) {
    return 'Not in browsers';
  }
  return row.granted ? 'Allowed' : 'Off';
}

function Status({ row, style }: { row: PermissionRow } & Pick<ListSideProps, 'style'>) {
  const theme = useTheme();
  // Red only for what the user can fix.
  const warn = row.granted === false && !unfixable(row);
  const color = warn ? WAKEDO_COLORS.alarmRed : theme.colors.onSurfaceVariant;
  return (
    <Text variant="labelLarge" style={[style, { color }]} testID={`permission-${row.id}-status`}>
      {statusText(row)}
    </Text>
  );
}

export function PermissionSection({ rows, onFix }: PermissionSectionProps) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <>
      <Divider />
      <List.Section title="Permissions">
        {rows.map((row) => {
          const { fix } = row;
          return (
            <ListItem
              key={row.id}
              title={row.title}
              description={row.description}
              left={listIcon(ICONS[row.id])}
              right={({ style }) => <Status row={row} style={style} />}
              onPress={fix === null ? undefined : () => onFix(fix)}
              accessibilityRole={fix === null ? undefined : 'button'}
              testID={`permission-${row.id}`}
            />
          );
        })}
      </List.Section>
    </>
  );
}
