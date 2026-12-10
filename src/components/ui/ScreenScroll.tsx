/**
 * @fileoverview The scrolling body of a standard screen: the Paper background, a readable column
 * width on wide windows, and room for the gesture bar at the bottom.
 */
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ScreenScrollProps {
  children: ReactNode;
  testID?: string;
}

const MAX_WIDTH = 640;

export function ScreenScroll({ children, testID }: ScreenScrollProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: 24 + insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
      keyboardShouldPersistTaps="handled"
      testID={testID}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
});
