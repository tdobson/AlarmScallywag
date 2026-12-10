/**
 * @fileoverview The playable game: score bar, buttons by mode, popping through the board,
 * undo, and the game-over message for play and alarm mode.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { selectionAt } from '@/core/blubbels/engine';
import type { Cell } from '@/types/blubbels.types';
import { BlubbelsGame, BUTTON_ROW_HEIGHT, boardSide } from './BlubbelsGame';
import { boardGeometry, bubbleCenter } from './board-geometry';
import { gameOverMessage } from './GameOverOverlay';
import { allCells, LAST_PAIR, nearlyFinishedGame } from './test-boards';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const SIZE = 400;
const geometry = boardGeometry(SIZE);

/** Lets the game measure itself, as onLayout would on a device: room for a 400 px board. */
function layOut() {
  fireEvent(screen.getByTestId('blubbels-game'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: SIZE, height: 1000 } },
  });
}

function tap(cell: Cell) {
  const center = bubbleCenter(geometry, cell.x, cell.y);
  // Hidden elements too: under the game-over message the board is hidden from screen readers.
  const surface = screen.getByTestId('blubbels-board-surface', { includeHiddenElements: true });
  fireEvent(surface, 'responderRelease', {
    nativeEvent: { locationX: center.x, locationY: center.y },
  });
}

describe('BlubbelsGame in play mode', () => {
  it('shows the score, the best score, Undo and New game', () => {
    render(<BlubbelsGame mode="play" seed={1} animate={false} highScore={250} />);

    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 0');
    expect(screen.getByText('Best: 250')).toBeOnTheScreen();
    expect(screen.getByTestId('blubbels-undo')).toBeDisabled();
    expect(screen.getByTestId('blubbels-new-game')).toBeEnabled();
    expect(screen.queryByTestId('blubbels-game-over')).toBeNull();
  });

  it('pops a cluster with two taps, reports activity, and undoes it', () => {
    const onActivity = jest.fn();
    const state = nearlyFinishedGame();
    // A second move, so the game goes on: an orange pair at the bottom of the left column.
    const grid = state.grid.map((column) => column.slice());
    grid[0][10] = { ...grid[0][10], color: 4 };
    grid[0][9] = { ...grid[0][9], color: 4 };
    render(
      <BlubbelsGame
        mode="play"
        seed={1}
        animate={false}
        initialState={{ ...state, grid }}
        onActivity={onActivity}
      />,
    );
    layOut();
    expect(selectionAt(grid, { x: 0, y: 10 })).toHaveLength(2);

    tap({ x: 0, y: 10 });
    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 0');
    tap({ x: 0, y: 10 });

    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 4');
    expect(onActivity).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('blubbels-game-over')).toBeNull();

    fireEvent.press(screen.getByTestId('blubbels-undo'));
    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 0');
    expect(screen.getByTestId('blubbels-undo')).toBeDisabled();
  });

  it('starts over on New game', () => {
    render(
      <BlubbelsGame mode="play" seed={2} animate={false} initialState={nearlyFinishedGame()} />,
    );
    layOut();
    tap(LAST_PAIR);

    fireEvent.press(screen.getByTestId('blubbels-new-game'));

    // A random board has clusters almost everywhere; the checkerboard had one.
    const board = screen.getByTestId('blubbels-board');
    expect(board.props.accessibilityLabel).toBe('Blubbels board, score 0');
  });

  it('says so when a game beats the best score, and keeps saying it after the caller saves it', () => {
    const onGameOver = jest.fn();
    const { rerender } = render(
      <BlubbelsGame
        mode="play"
        animate={false}
        highScore={2}
        initialState={nearlyFinishedGame()}
        onGameOver={onGameOver}
      />,
    );
    layOut();

    tap(LAST_PAIR);
    tap(LAST_PAIR);
    rerender(
      <BlubbelsGame
        mode="play"
        animate={false}
        highScore={4}
        initialState={nearlyFinishedGame()}
        onGameOver={onGameOver}
      />,
    );

    expect(onGameOver).toHaveBeenCalledWith(4);
    expect(screen.getByTestId('blubbels-game-over')).toBeOnTheScreen();
    expect(screen.getByText('New best score!')).toBeOnTheScreen();
    expect(screen.getByTestId('blubbels-game-over-continue')).toHaveTextContent('New game');
  });
});

describe('BlubbelsGame game over with animations', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('reports the end at once but shows the message only after the last move has landed', () => {
    jest.useFakeTimers();
    const onGameOver = jest.fn();
    render(
      <BlubbelsGame mode="alarm" initialState={nearlyFinishedGame()} onGameOver={onGameOver} />,
    );
    layOut();

    tap(LAST_PAIR);
    tap(LAST_PAIR);

    expect(onGameOver).toHaveBeenCalledWith(4);
    expect(screen.queryByTestId('blubbels-game-over')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.getByTestId('blubbels-game-over')).toBeOnTheScreen();
  });
});

describe('BlubbelsGame in alarm mode', () => {
  it('offers neither Undo nor New game and shows the points needed', () => {
    render(<BlubbelsGame mode="alarm" seed={1} animate={false} />);

    expect(screen.queryByTestId('blubbels-undo')).toBeNull();
    expect(screen.queryByTestId('blubbels-new-game')).toBeNull();
    expect(screen.getByText('Need: 500')).toBeOnTheScreen();
  });

  it('reports activity before the game-over score and asks to try again', () => {
    const calls: string[] = [];
    render(
      <BlubbelsGame
        mode="alarm"
        animate={false}
        initialState={nearlyFinishedGame()}
        onActivity={() => calls.push('activity')}
        onGameOver={(score) => calls.push(`over ${score}`)}
      />,
    );
    layOut();

    tap(LAST_PAIR);
    tap(LAST_PAIR);

    expect(calls).toEqual(['activity', 'over 4']);
    expect(screen.getByTestId('blubbels-game-over')).toBeOnTheScreen();
    expect(screen.getByText('Your score: 4')).toBeOnTheScreen();
    expect(screen.getByText('You need 500 to turn off the alarm, try again!')).toBeOnTheScreen();

    // The board is frozen under the message.
    tap({ x: 0, y: 0 });
    expect(calls).toHaveLength(2);

    fireEvent.press(screen.getByTestId('blubbels-game-over-continue'));
    expect(screen.queryByTestId('blubbels-game-over')).toBeNull();
    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 0');
  });

  it('congratulates when the score is enough', () => {
    render(
      <BlubbelsGame
        mode="alarm"
        threshold={4}
        animate={false}
        initialState={nearlyFinishedGame()}
      />,
    );
    layOut();

    tap(LAST_PAIR);
    tap(LAST_PAIR);

    expect(screen.getByText('Congratulations!')).toBeOnTheScreen();
    expect(screen.getByTestId('blubbels-game-over-continue')).toHaveTextContent('OK');
  });
});

describe('boardSide', () => {
  it('fits the largest square next to the score bar and the buttons', () => {
    expect(boardSide(null, true)).toBe(0);
    expect(boardSide({ width: 412, height: 915 }, true)).toBe(412);
    expect(boardSide({ width: 1280, height: 800 }, true)).toBe(800 - 44 - BUTTON_ROW_HEIGHT);
    expect(boardSide({ width: 1280, height: 800 }, false)).toBe(800 - 44);
    expect(boardSide({ width: 100, height: 50 }, true)).toBe(0);
  });
});

describe('gameOverMessage', () => {
  it('follows AlarmBlubbels::checkScore in alarm mode', () => {
    expect(gameOverMessage('alarm', 500, 500)).toBe('Congratulations!');
    expect(gameOverMessage('alarm', 499, 500)).toBe(
      'You need 500 to turn off the alarm, try again!',
    );
  });

  it('only mentions a new best in play mode', () => {
    expect(gameOverMessage('play', 10, 500, 9)).toBe('New best score!');
    expect(gameOverMessage('play', 9, 500, 9)).toBeNull();
    expect(gameOverMessage('play', 9, 500)).toBeNull();
  });
});

describe('test boards', () => {
  it('nearlyFinishedGame has exactly one move', () => {
    const { grid } = nearlyFinishedGame();
    const moves = allCells().filter((cell) => selectionAt(grid, cell).length > 0);
    expect(moves).toEqual([LAST_PAIR, { x: LAST_PAIR.x + 1, y: 0 }]);
  });
});
