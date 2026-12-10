/**
 * @fileoverview The overflow menu in the top right corner of Home (the bottom right belongs to
 * the page-corner art): Play Blubbels, Test alarm, Settings, About.
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu } from 'react-native-paper';
import { WAKEDO_COLORS } from '@/constants/theme';

export interface HomeMenuProps {
  onPlay: () => void;
  onTestAlarm: () => void;
  onSettings: () => void;
  onAbout: () => void;
}

export function HomeMenu({ onPlay, onTestAlarm, onSettings, onAbout }: HomeMenuProps) {
  const [open, setOpen] = useState(false);
  // Paper's Menu runs a hide animation when it mounts closed, and when that ends it unmounts the
  // menu even if it was opened in the meantime. A tap in the first ~200 ms after Home appears then
  // leaves the menu "open" but invisible, and every later tap does nothing. A fresh Menu for each
  // opening (mounted already visible) avoids that.
  const [opening, setOpening] = useState(0);
  const openMenu = () => {
    setOpening((count) => count + 1);
    setOpen(true);
  };
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <Menu
      key={opening}
      visible={open}
      onDismiss={() => setOpen(false)}
      anchorPosition="bottom"
      anchor={
        <IconButton
          icon="dots-vertical"
          iconColor={WAKEDO_COLORS.label}
          size={22}
          style={styles.button}
          onPress={openMenu}
          accessibilityLabel="More options"
          testID="home-menu"
        />
      }
    >
      <Menu.Item
        leadingIcon="gamepad-variant-outline"
        title="Play Blubbels"
        onPress={choose(onPlay)}
        testID="menu-play"
      />
      <Menu.Item
        leadingIcon="alarm-check"
        title="Test alarm"
        onPress={choose(onTestAlarm)}
        testID="menu-test"
      />
      <Menu.Item
        leadingIcon="cog-outline"
        title="Settings"
        onPress={choose(onSettings)}
        testID="menu-settings"
      />
      <Menu.Item
        leadingIcon="information-outline"
        title="About"
        onPress={choose(onAbout)}
        testID="menu-about"
      />
    </Menu>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, backgroundColor: 'rgba(20, 21, 24, 0.55)' },
});
