/**
 * @fileoverview A compact strip above the clock card listing what stops the alarm from ringing
 * properly, each with its fix button (or as a plain hint on the web: keep the tab open).
 */
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Surface, Text, useTheme } from 'react-native-paper';
import type { AlarmBlocker, PermissionFix } from '../permissions';

export interface AlarmBlockerBannerProps {
  blockers: AlarmBlocker[];
  onFix: (fix: PermissionFix) => void;
}

function BlockerLine({
  blocker,
  onFix,
}: {
  blocker: AlarmBlocker;
  onFix: AlarmBlockerBannerProps['onFix'];
}) {
  const theme = useTheme();
  const { fix } = blocker;
  return (
    <View style={styles.line} testID={`blocker-${blocker.id}`}>
      <Icon
        source={fix === null ? 'information-outline' : 'alert-outline'}
        size={18}
        color={fix === null ? theme.colors.onSurfaceVariant : theme.colors.tertiary}
      />
      <Text variant="bodySmall" style={styles.message}>
        {blocker.message}
      </Text>
      {fix !== null ? (
        <Button compact mode="text" onPress={() => onFix(fix)} testID={`blocker-${blocker.id}-fix`}>
          {blocker.fixLabel ?? 'Fix'}
        </Button>
      ) : null}
    </View>
  );
}

export function AlarmBlockerBanner({ blockers, onFix }: AlarmBlockerBannerProps) {
  if (blockers.length === 0) {
    return null;
  }
  return (
    <Surface elevation={2} style={styles.banner} testID="alarm-blockers">
      {blockers.map((blocker) => (
        <BlockerLine key={blocker.id} blocker={blocker} onFix={onFix} />
      ))}
    </Surface>
  );
}

const styles = StyleSheet.create({
  banner: { paddingHorizontal: 12, paddingVertical: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  message: { flex: 1 },
});
