/**
 * @fileoverview The Permissions section of Settings: one row per thing the alarm needs, with its
 * state, and a tap that opens the matching settings page (or asks, on the web).
 */
import { List, Text, useTheme } from 'react-native-paper';
import { SettingRow } from '@/components/ui';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { PermissionFix, PermissionRow } from '../permissions';

export interface PermissionSectionProps {
  rows: PermissionRow[];
  onFix: (fix: PermissionFix) => void;
}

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

function Status({ row }: { row: PermissionRow }) {
  const theme = useTheme();
  // Red only for what the user can fix.
  const warn = row.granted === false && !unfixable(row);
  const color = warn ? WAKEDO_COLORS.alarmRed : theme.colors.onSurfaceVariant;
  return (
    <Text variant="labelLarge" style={{ color }} testID={`permission-${row.id}-status`}>
      {statusText(row)}
    </Text>
  );
}

export function PermissionSection({ rows, onFix }: PermissionSectionProps) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <List.Section title="Permissions">
      {rows.map((row) => {
        const { fix } = row;
        return (
          <SettingRow
            key={row.id}
            title={row.title}
            description={row.description}
            onPress={fix === null ? undefined : () => onFix(fix)}
            testID={`permission-${row.id}`}
          >
            <Status row={row} />
          </SettingRow>
        );
      })}
    </List.Section>
  );
}
