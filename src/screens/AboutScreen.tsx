/**
 * @fileoverview About the app: a card with what it is and the EvilAlarm it is based on, then
 * Material list sections for the people who made that (after legacy/maemo/forms/about.ui), the
 * artwork and code credits, and the licence with links to its full text and to the source. The
 * credits themselves live in about/credits.ts.
 */
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Card, Divider, List, Text, useTheme } from 'react-native-paper';
import { ListItem, listIcon, ScreenScroll } from '@/components/ui';
import { APP_NAME } from '@/constants/brand';
import { ARTWORK, AUTHORS, type CreditEntry, LICENCE_LINKS, OTHER_CODE } from './about/credits';

export { GPL_URL, PILPI_URL, UPSTREAM_URL } from './about/credits';

export const APP_VERSION = '2.0.0';

const ICON = require('../../assets/icon.png');

function openLink(url: string) {
  Linking.openURL(url).catch((error: unknown) =>
    console.warn(`${APP_NAME}: could not open the link`, error),
  );
}

const openIcon = listIcon('open-in-new');

function CreditItem({ entry }: { entry: CreditEntry }) {
  const { url } = entry;
  return (
    <ListItem
      title={entry.title}
      description={entry.description}
      left={listIcon(entry.icon)}
      right={url ? openIcon : undefined}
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

function AppCard() {
  const theme = useTheme();
  const dim = { color: theme.colors.onSurfaceVariant };
  return (
    <Card mode="contained" style={styles.card} testID="about-card">
      <Card.Content style={styles.cardContent}>
        <View style={styles.header}>
          <Image source={ICON} style={styles.icon} accessibilityIgnoresInvertColors />
          <View style={styles.titles}>
            <Text variant="headlineSmall">{APP_NAME}</Text>
            <Text variant="bodyMedium" style={dim}>
              {`Version ${APP_VERSION}, based on EvilAlarm`}
            </Text>
          </View>
        </View>
        <Text variant="bodyLarge">
          {`${APP_NAME} is an alarm clock you cannot turn off while you are still asleep: to ` +
            'stop it you play a bubble game until you score enough points. The other alarm ' +
            'types make you keep the phone moving, or just give you a Stop button.'}
        </Text>
        <Text variant="bodyMedium" style={dim}>
          It is a port of EvilAlarm, the Nokia N900 app of 2010. Blubbels and the alarm types come
          from there.
        </Text>
      </Card.Content>
    </Card>
  );
}

export default function AboutScreen() {
  const theme = useTheme();
  const dim = { color: theme.colors.onSurfaceVariant };
  return (
    <ScreenScroll testID="about-screen">
      <AppCard />
      <CreditList title="Based on EvilAlarm" entries={AUTHORS} />
      <Divider />
      <CreditList title="Artwork" entries={ARTWORK} />
      <Divider />
      <CreditList title="Also built on" entries={OTHER_CODE} />
      <Divider />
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
  card: { margin: 16, marginBottom: 8 },
  cardContent: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  icon: { width: 64, height: 64, borderRadius: 14 },
  titles: { flexShrink: 1, gap: 2 },
  paragraph: { paddingHorizontal: 16, paddingBottom: 8 },
  note: { paddingTop: 8 },
});
