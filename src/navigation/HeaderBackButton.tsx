/**
 * @fileoverview The back arrow in the header on the web, as a full 44 x 44 touch target (React
 * Navigation's own is about 30 px tall there). Android keeps the native header's back button.
 */
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { Platform, StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';

interface HeaderBackButtonProps {
  tintColor?: string;
  onPress: () => void;
}

export function HeaderBackButton({ tintColor, onPress }: HeaderBackButtonProps) {
  return (
    <IconButton
      icon="arrow-left"
      size={24}
      iconColor={tintColor}
      onPress={onPress}
      style={styles.button}
      accessibilityLabel="Go back"
      testID="header-back"
    />
  );
}

/** Screen options for the stack: the bigger back button on the web, nothing elsewhere. */
export function backButtonOptions(goBack: () => void): NativeStackNavigationOptions {
  if (Platform.OS !== 'web') {
    return {};
  }
  return {
    headerLeft: ({ canGoBack, tintColor }) =>
      canGoBack ? <HeaderBackButton tintColor={tintColor} onPress={goBack} /> : null,
  };
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, margin: 0, marginLeft: 4, borderRadius: 22 },
});
