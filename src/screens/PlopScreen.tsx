/**
 * @fileoverview Plop for fun, from the Home menu: New game and the best score, which is saved
 * when a game ends.
 */
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlopGame } from '@/components/plop/PlopGame';
import { WAKEDO_COLORS } from '@/constants/theme';
import { useAppState } from '@/state/AppStateProvider';

export default function PlopScreen() {
  const { data, actions } = useAppState();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingBottom: 12 + insets.bottom }]} testID="plop-screen">
      <PlopGame
        mode="play"
        highScore={data.plopHighScore}
        onGameOver={(score) => {
          actions.recordPlopScore(score);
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
