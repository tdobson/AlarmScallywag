/**
 * @fileoverview Blubbels for fun, from the Home menu: Undo, New game and the best score, which is
 * saved when a game ends.
 */
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlubbelsGame } from '@/components/blubbels/BlubbelsGame';
import { WAKEDO_COLORS } from '@/constants/theme';
import { useAppState } from '@/state/AppStateProvider';

export default function PlayScreen() {
  const { data, actions } = useAppState();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingBottom: 12 + insets.bottom }]} testID="play-screen">
      <BlubbelsGame
        mode="play"
        highScore={data.blubbelsHighScore}
        onGameOver={(score) => {
          actions.recordBlubbelsScore(score);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: WAKEDO_COLORS.background,
    paddingHorizontal: 8,
    paddingTop: 12,
  },
});
