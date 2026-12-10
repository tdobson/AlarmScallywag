/**
 * @fileoverview About EvilAlarm (legacy/maemo/forms/about.ui): what it is, who made it, the licence
 * and the upstream repository.
 */
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Button, List, Text, useTheme } from 'react-native-paper';
import { ScreenScroll } from '@/components/ui';

export const APP_VERSION = '2.0.0';
export const UPSTREAM_URL = 'https://github.com/cpulvermacher/EvilAlarm';

/** Paper buttons wrap their label in their own Text. */
const LABELS = { source: 'Source code on GitHub' } as const;

const ICON = require('../../assets/icon.png');

function openUpstream() {
  Linking.openURL(UPSTREAM_URL).catch((error: unknown) =>
    console.warn('EvilAlarm: could not open the link', error),
  );
}

export default function AboutScreen() {
  const theme = useTheme();
  const dim = { color: theme.colors.onSurfaceVariant };
  return (
    <ScreenScroll testID="about-screen">
      <View style={styles.header}>
        <Image source={ICON} style={styles.icon} accessibilityIgnoresInvertColors />
        <View style={styles.titles}>
          <Text variant="headlineSmall">EvilAlarm</Text>
          <Text variant="bodyMedium" style={dim}>
            {`Version ${APP_VERSION}`}
          </Text>
        </View>
      </View>
      <Text variant="bodyLarge" style={styles.paragraph}>
        EvilAlarm is an alarm clock you cannot turn off while you are still asleep. Depending on the
        alarm type you have to score enough points in a game of Blubbels, keep the phone moving, or
        at least find the Stop button.
      </Text>
      <List.Section title="Credits">
        <List.Item
          title="Original app (2010)"
          description="Christian Pulvermacher, for the Nokia N900"
          left={(props) => <List.Icon {...props} icon="cellphone" />}
        />
        <List.Item
          title="Wakedo user interface"
          description="pilpi"
          left={(props) => <List.Icon {...props} icon="palette-outline" />}
        />
        <List.Item
          title="This port"
          description="React Native and Expo, for Android and the web"
          left={(props) => <List.Icon {...props} icon="source-branch" />}
        />
      </List.Section>
      <List.Section title="Licence">
        <Text variant="bodyMedium" style={styles.paragraph}>
          GNU General Public License, version 2 or (at your option) any later version
          (GPL-2.0-or-later).
        </Text>
        <View style={styles.paragraph}>
          <Button mode="outlined" icon="github" onPress={openUpstream} testID="about-upstream">
            {LABELS.source}
          </Button>
        </View>
      </List.Section>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  icon: { width: 64, height: 64, borderRadius: 14 },
  titles: { gap: 2 },
  paragraph: { paddingHorizontal: 16, paddingBottom: 8 },
});
