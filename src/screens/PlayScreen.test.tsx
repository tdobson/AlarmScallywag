/**
 * @fileoverview Free play: the game gets the best score and reports finished games to the state.
 */
import { screen } from '@testing-library/react-native';
import type { BlubbelsGameProps } from '@/components/blubbels/BlubbelsGame';
import { useAppState } from '@/state/AppStateProvider';
import PlayScreen from './PlayScreen';
import { fakeAppState, renderScreen } from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));

const mockGameProps = jest.fn<void, [BlubbelsGameProps]>();
jest.mock('@/components/blubbels/BlubbelsGame', () => ({
  BlubbelsGame: (props: BlubbelsGameProps) => {
    mockGameProps(props);
    return null;
  },
}));

function lastGameProps(): BlubbelsGameProps {
  const call = mockGameProps.mock.calls.at(-1);
  if (call === undefined) {
    throw new Error('BlubbelsGame was not rendered');
  }
  return call[0];
}

describe('PlayScreen', () => {
  it('plays with Undo and the best score, and saves the score when a game ends', () => {
    const state = fakeAppState({ data: { blubbelsHighScore: 1234 } });
    jest.mocked(useAppState).mockReturnValue(state);
    renderScreen('Play', PlayScreen);

    expect(screen.getByTestId('play-screen')).toBeOnTheScreen();
    const props = lastGameProps();
    expect(props.mode).toBe('play');
    expect(props.highScore).toBe(1234);
    props.onGameOver?.(1500);
    expect(state.actions.recordBlubbelsScore).toHaveBeenCalledWith(1500);
  });
});
