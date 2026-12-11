/**
 * @fileoverview The top bar of every screen of the stack but Home and Ring: a Material 3 small top
 * app bar from React Native Paper, the same as Home's, with the back arrow (a 48 x 48 target), the
 * screen's title and the screen's own actions (headerRight, such as the editor's delete button).
 * React Navigation's own header used another typeface, size and weight, with a line under it.
 */
import type { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { StyleSheet } from 'react-native';
import { Appbar, useTheme } from 'react-native-paper';

export function StackHeader({ navigation, route, options, back }: NativeStackHeaderProps) {
  const { colors } = useTheme();
  const canGoBack = back !== undefined;
  const title = typeof options.title === 'string' ? options.title : route.name;
  return (
    <Appbar.Header mode="small" testID="stack-header">
      {canGoBack ? (
        <Appbar.BackAction
          onPress={navigation.goBack}
          accessibilityLabel="Go back"
          style={styles.back}
          testID="header-back"
        />
      ) : null}
      <Appbar.Content title={title} />
      {options.headerRight?.({ tintColor: colors.onSurface, canGoBack })}
    </Appbar.Header>
  );
}

const styles = StyleSheet.create({
  // A 48 x 48 touch target (Paper draws 40 x 40), as the menu button on Home.
  back: { margin: 0, marginLeft: 4, width: 48, height: 48, borderRadius: 24 },
});
