/**
 * @fileoverview The overflow menu at the right end of Home's top bar: Play Blubbels, Play Plop,
 * Test alarm, Settings, About and credits.
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu, useTheme } from 'react-native-paper';

export interface HomeMenuProps {
  onPlay: () => void;
  onPlayPlop: () => void;
  onTestAlarm: () => void;
  onSettings: () => void;
  onAbout: () => void;
}

export function HomeMenu({ onPlay, onPlayPlop, onTestAlarm, onSettings, onAbout }: HomeMenuProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  // Paper's Menu runs a hide animation when it mounts closed, and when that ends it unmounts the
  // menu even if it was opened in the meantime, and moves focus to the anchor (on the web, focus
  // jumps to this button as soon as Home loads). So there is no Menu until the first opening, and
  // a fresh one (mounted already visible) for each opening after that. A Menu that has been open
  // stays mounted once closed, so its hide animation can hand focus back to the button.
  const [opening, setOpening] = useState(0);
  const openMenu = () => {
    setOpening((count) => count + 1);
    setOpen(true);
  };
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const button = (
    <IconButton
      icon="dots-vertical"
      iconColor={colors.onSurface}
      size={24}
      style={styles.button}
      onPress={openMenu}
      accessibilityLabel="More options"
      testID="home-menu"
    />
  );
  if (opening === 0) {
    return button;
  }
  return (
    <Menu
      key={opening}
      visible={open}
      onDismiss={() => setOpen(false)}
      anchorPosition="bottom"
      anchor={button}
    >
      <Menu.Item
        leadingIcon="gamepad-variant-outline"
        title="Play Blubbels"
        onPress={choose(onPlay)}
        testID="menu-play"
      />
      <Menu.Item
        leadingIcon="arrow-down-bold-circle-outline"
        title="Play Plop"
        onPress={choose(onPlayPlop)}
        testID="menu-play-plop"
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
        title="About and credits"
        onPress={choose(onAbout)}
        testID="menu-about"
      />
    </Menu>
  );
}

const styles = StyleSheet.create({
  // A 48 x 48 touch target, as Appbar.Action has.
  button: { margin: 0, marginRight: 4, width: 48, height: 48, borderRadius: 24 },
});
