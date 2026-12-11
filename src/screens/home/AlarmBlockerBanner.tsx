/**
 * @fileoverview A slim strip under Home's top bar listing what stops the alarms from ringing
 * properly: one line each, icon, short text and its fix button. A plain hint (keep the tab open)
 * has a close button instead and stays away for the rest of the session once closed.
 *
 * The lines are 32 px tall so the list keeps its room. A button reaches past its line where
 * nothing else can be touched (hitSlop does nothing on the web): 6 px up into the strip's top
 * padding on the first line, 6 px down over the top edge of the list (the strip sits above it) on
 * the last. So a single line has a full 44 x 44 target, and two lines share the strip between them
 * (38 px each) rather than overlap.
 */
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Button, Icon, IconButton, Surface, Text, useTheme } from 'react-native-paper';
import type { AlarmPlatform } from '@/types/platform.types';
import type { AlarmBlocker, PermissionFix } from '../permissions';
import { isDismissible, shortBlockerText } from './blocker-text';
import { useDismissedHints } from './use-dismissed-hints';

export interface AlarmBlockerBannerProps {
  blockers: AlarmBlocker[];
  kind: AlarmPlatform['kind'];
  onFix: (fix: PermissionFix) => void;
}

const LINE_HEIGHT = 32;
const TARGET = 44;
const SPILL = (TARGET - LINE_HEIGHT) / 2;

/** Where a line sits in the strip: its buttons reach out of the strip's ends only. */
interface LinePlace {
  first: boolean;
  last: boolean;
}

function targetBox({ first, last }: LinePlace): ViewStyle {
  const above = first ? SPILL : 0;
  const below = last ? SPILL : 0;
  return { height: LINE_HEIGHT + above + below, marginTop: -above, marginBottom: -below };
}

interface BlockerLineProps {
  blocker: AlarmBlocker;
  kind: AlarmPlatform['kind'];
  place: LinePlace;
  onFix: AlarmBlockerBannerProps['onFix'];
  onDismiss: (id: string) => void;
}

function BlockerAction({ blocker, place, onFix, onDismiss }: Omit<BlockerLineProps, 'kind'>) {
  const box = targetBox(place);
  const { fix } = blocker;
  if (fix !== null) {
    return (
      <Button
        compact
        mode="text"
        onPress={() => onFix(fix)}
        style={[styles.action, box]}
        contentStyle={[styles.actionContent, { height: box.height }]}
        labelStyle={styles.actionLabel}
        testID={`blocker-${blocker.id}-fix`}
      >
        {blocker.fixLabel ?? 'Fix'}
      </Button>
    );
  }
  if (!isDismissible(blocker)) {
    return null;
  }
  return (
    <IconButton
      icon="close"
      size={18}
      onPress={() => onDismiss(blocker.id)}
      style={[styles.close, box]}
      accessibilityLabel="Dismiss hint"
      testID={`blocker-${blocker.id}-dismiss`}
    />
  );
}

function BlockerLine({ blocker, kind, place, onFix, onDismiss }: BlockerLineProps) {
  const theme = useTheme();
  const hint = blocker.fix === null;
  return (
    <View style={styles.line} testID={`blocker-${blocker.id}`}>
      <Icon
        source={hint ? 'information-outline' : 'alert-outline'}
        size={16}
        color={hint ? theme.colors.onSurfaceVariant : theme.colors.tertiary}
      />
      <Text
        variant="bodySmall"
        numberOfLines={1}
        style={styles.message}
        accessibilityLabel={blocker.message}
      >
        {shortBlockerText(blocker.id, kind)}
      </Text>
      <BlockerAction blocker={blocker} place={place} onFix={onFix} onDismiss={onDismiss} />
    </View>
  );
}

export function AlarmBlockerBanner({ blockers, kind, onFix }: AlarmBlockerBannerProps) {
  const { isDismissed, dismiss } = useDismissedHints();
  const shown = blockers.filter((blocker) => !(isDismissible(blocker) && isDismissed(blocker.id)));
  if (shown.length === 0) {
    return null;
  }
  return (
    <Surface elevation={2} style={styles.banner} testID="alarm-blockers">
      {shown.map((blocker, index) => (
        <BlockerLine
          key={blocker.id}
          blocker={blocker}
          kind={kind}
          place={{ first: index === 0, last: index === shown.length - 1 }}
          onFix={onFix}
          onDismiss={dismiss}
        />
      ))}
    </Surface>
  );
}

const styles = StyleSheet.create({
  // Above the list, so the last line's buttons can reach over its top edge.
  banner: { zIndex: 1, paddingLeft: 12, paddingRight: 4, paddingTop: SPILL },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, height: LINE_HEIGHT },
  message: { flex: 1 },
  action: { minWidth: TARGET },
  actionContent: { minWidth: TARGET },
  actionLabel: { marginVertical: 0 },
  close: { width: TARGET, margin: 0 },
});
