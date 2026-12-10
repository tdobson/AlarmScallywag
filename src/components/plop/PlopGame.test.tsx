/**
 * @fileoverview The playable Plop game: the score bar, press-slide-release through the board,
 * cancelling off the board, and the game-over message.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GRID_SIZE } from '@/constants/blubbels';
import { plopFromRows } from '@/core/plop/test-utils';
import { PlopGame, plopSide } from './PlopGame';
import { previewLabel } from './PlopMarks';
import { columnAtX, columnCenterX, PLOP_HEIGHT_PER_SIDE, plopGeometry } from './plop-geometry';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const WIDTH = 400;
const geometry = plopGeometry(WIDTH);

function layOut() {
  fireEvent(screen.getByTestId('plop-game'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: 1000 } },
  });
}

/** A touch at a column, `rows` cells down from the top of the board (negative: in the strip). */
function at(column: number, rows = 3) {
  const x = columnCenterX(geometry.board, column);
  const y = geometry.strip + rows * geometry.board.pitch;
  // The surface starts at page (10, 50).
  return { nativeEvent: { locationX: x, locationY: y, pageX: x + 10, pageY: y + 50 } };
}

function surface() {
  return screen.getByTestId('plop-board-surface', { includeHiddenElements: true });
}

/** Column 0 full; GGG on the bottom row of columns 1 to 3; G then B waiting. */
function board(queue = 'GB') {
  const rows = Array.from({ length: GRID_SIZE }, (_, y) => `${y % 2 ? 'R' : 'B'}..........`);
  rows[GRID_SIZE - 1] = 'BGGG.......';
  return plopFromRows(rows, queue);
}

describe('PlopGame', () => {
  it('shows the score, what is needed and the bubbles left in alarm mode, with no buttons', () => {
    render(<PlopGame mode="alarm" threshold={500} animate={false} initialState={board()} />);

    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 0');
    expect(screen.getByText('Need: 500')).toBeOnTheScreen();
    expect(screen.getByTestId('score-bar-info')).toHaveTextContent('Left: 2');
    expect(screen.queryByTestId('plop-new-game')).toBeNull();
  });

  it('previews while pressed, follows a slide, and drops where the finger lets go', () => {
    const onActivity = jest.fn();
    render(<PlopGame mode="play" animate={false} initialState={board()} onActivity={onActivity} />);
    layOut();

    fireEvent(surface(), 'responderGrant', at(8));
    expect(screen.getByTestId('plop-preview')).toBeOnTheScreen();
    fireEvent(surface(), 'responderMove', at(4, -0.5));
    fireEvent(surface(), 'responderRelease', at(4, 6));

    expect(onActivity).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('blubbels-score')).toHaveTextContent('Score: 16');
    expect(screen.getByTestId('score-bar-info')).toHaveTextContent('Left: 1');
    expect(screen.queryByTestId('plop-preview')).toBeNull();
  });

  it('cancels when the finger leaves the board, which is not a move', () => {
    const onActivity = jest.fn();
    render(
      <PlopGame mode="alarm" animate={false} initialState={board()} onActivity={onActivity} />,
    );
    layOut();

    fireEvent(surface(), 'responderGrant', at(4));
    const off = at(4);
    off.nativeEvent.pageY += geometry.height + 40;
    fireEvent(surface(), 'responderMove', off);
    expect(screen.queryByTestId('plop-preview')).toBeNull();
    fireEvent(surface(), 'responderRelease', off);

    expect(onActivity).not.toHaveBeenCalled();
    expect(screen.getByTestId('score-bar-info')).toHaveTextContent('Left: 2');
  });

  it('shows the result when the bag runs out and starts again on OK', () => {
    const onGameOver = jest.fn();
    const onGameOverContinue = jest.fn();
    render(
      <PlopGame
        mode="alarm"
        threshold={10}
        animate={false}
        initialState={board('G')}
        onGameOver={onGameOver}
        onGameOverContinue={onGameOverContinue}
      />,
    );
    layOut();

    fireEvent(surface(), 'responderGrant', at(4));
    fireEvent(surface(), 'responderRelease', at(4));

    expect(onGameOver).toHaveBeenCalledWith(16);
    expect(screen.getByText('Congratulations!')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('blubbels-game-over-continue'));
    expect(onGameOverContinue).toHaveBeenCalledWith(16);
    expect(screen.queryByTestId('blubbels-game-over')).toBeNull();
  });
});

describe('Plop layout helpers', () => {
  it('fits strip and board in the space left by the score bar and the button', () => {
    expect(plopSide(null, true)).toBe(0);
    expect(plopSide({ width: 360, height: 2000 }, true)).toBe(360);
    const side = plopSide({ width: 2000, height: 600 }, false);
    expect(side * PLOP_HEIGHT_PER_SIDE).toBeLessThanOrEqual(600 - 44);
    expect(plopGeometry(side).height).toBeLessThanOrEqual(600 - 44);
  });

  it('maps a point to its column, clamping the margins and refusing points off the board', () => {
    expect(columnAtX(geometry.board, columnCenterX(geometry.board, 0))).toBe(0);
    expect(columnAtX(geometry.board, columnCenterX(geometry.board, 10))).toBe(10);
    expect(columnAtX(geometry.board, 0)).toBe(0);
    expect(columnAtX(geometry.board, geometry.width)).toBe(10);
    expect(columnAtX(geometry.board, -1)).toBeNull();
    expect(columnAtX(geometry.board, geometry.width + 1)).toBeNull();
  });

  it('labels a popping drop with its points and a quiet one with its share of four', () => {
    expect(previewLabel({ column: 0, row: 0, joined: [], points: 49, cascades: 0 })).toBe('+49');
    const joined = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ];
    expect(previewLabel({ column: 0, row: 0, joined, points: 0, cascades: 0 })).toBe('2/4');
  });
});
