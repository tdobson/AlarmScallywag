/**
 * @fileoverview About the app: what it is, the EvilAlarm it is based on and the people who
 * made that (after legacy/maemo/forms/about.ui), the artwork credits, and the licence with links
 * to its full text and to the upstream source. The credits themselves live in about/credits.ts.
 */
import { Image, Linking, Platform, StyleSheet, View } from 'react-native';
import { List, Text, useTheme } from 'react-native-paper';
import { ScreenScroll } from '@/components/ui';
import { APP_NAME } from '@/constants/brand';
import { ARTWORK, AUTHORS, type CreditEntry, LICENCE_LINKS, OTHER_CODE } from './about/credits';
import { QT_CLOCKS_BSD_NOTICE } from './about/licence-texts';

export { GPL_URL, PILPI_URL, UPSTREAM_URL } from './about/credits';

export const APP_VERSION = '2.0.0';

const ICON = require('../../assets/icon.png');

function openLink(url: string) {
  Linking.openURL(url).catch((error: unknown) =>
    console.warn(`${APP_NAME}: could not open the link`, error),
  );
}

function CreditItem({ entry }: { entry: CreditEntry }) {
  const { url } = entry;
  return (
    <List.Item
      title={entry.title}
      description={entry.description}
      titleNumberOfLines={2}
      descriptionNumberOfLines={4}
      left={(props) => <List.Icon {...props} icon={entry.icon} />}
      right={url ? (props) => <List.Icon {...props} icon="open-in-new" /> : undefined}
      onPress={url ? () => openLink(url) : undefined}
      accessibilityRole={url ? 'link' : undefined}
      accessibilityHint={url ? 'Opens in the browser' : undefined}
      testID={`about-${entry.id}`}
    />
  );
}

function CreditList({ title, entries }: { title: string; entries: readonly CreditEntry[] }) {
  return (
    <List.Section title={title}>
      {entries.map((entry) => (
        <CreditItem key={entry.id} entry={entry} />
      ))}
    </List.Section>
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
          <Text variant="headlineSmall">{APP_NAME}</Text>
          <Text variant="bodyMedium" style={dim}>
            {`Version ${APP_VERSION}, based on EvilAlarm`}
          </Text>
        </View>
      </View>
      <Text variant="bodyLarge" style={styles.paragraph}>
        {`${APP_NAME} is an alarm clock you cannot turn off while you are still asleep: to stop ` +
          'it you play a bubble game until you score enough points. The other alarm types make ' +
          'you keep the phone moving, or just give you a Stop button.'}
      </Text>
      <Text variant="bodyMedium" style={[styles.paragraph, dim]}>
        It is a port of EvilAlarm, the Nokia N900 app of 2010. Blubbels, the alarm types and the
        clock face all come from there.
      </Text>
      <CreditList title="Based on EvilAlarm" entries={AUTHORS} />
      <CreditList title="Artwork" entries={ARTWORK} />
      <CreditList title="Also built on" entries={OTHER_CODE} />
      <List.Accordion
        title="Qt clocks example licence (BSD)"
        left={(props) => <List.Icon {...props} icon="text-box-outline" />}
        testID="about-qt-licence"
      >
        <Text variant="bodySmall" style={[styles.notice, dim]} selectable>
          {QT_CLOCKS_BSD_NOTICE}
        </Text>
      </List.Accordion>
      <List.Section title="Licence">
        <Text variant="bodyMedium" style={styles.paragraph}>
          {`${APP_NAME}, like EvilAlarm, is free software under the GNU General Public License, ` +
            'version 2 or (at your option) any later version (GPL-2.0-or-later). It comes with no ' +
            'warranty.'}
        </Text>
        {LICENCE_LINKS.map((entry) => (
          <CreditItem key={entry.id} entry={entry} />
        ))}
        <Text variant="bodyMedium" style={[styles.paragraph, styles.note, dim]}>
          The open-source libraries it uses keep their own licences.
        </Text>
      </List.Section>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  icon: { width: 64, height: 64, borderRadius: 14 },
  titles: { flexShrink: 1, gap: 2 },
  paragraph: { paddingHorizontal: 16, paddingBottom: 8 },
  note: { paddingTop: 8 },
  notice: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    fontFamily: Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' }),
  },
});
