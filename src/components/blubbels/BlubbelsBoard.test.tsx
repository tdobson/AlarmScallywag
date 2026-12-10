/**
 * @fileoverview The board draws every bubble, the selection and the score, sizes itself from its
 * layout, and turns touches, clicks and mouse moves into cells.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Circle, Path, Text as SvgText } from 'react-native-svg';
import { newGame, selectionAt } from '@/core/blubbels/engine';
import { createRng } from '@/core/blubbels/rng';
import type { Cell } from '@/types/blubbels.types';
import { BlubbelsBoard } from './BlubbelsBoard';
import { boardGeometry, bubbleCenter, selectionBadge } from './board-geometry';
import { L_OUTSIDE, L_SHAPE, LAST_PAIR, lShapedGame, nearlyFinishedGame } from './test-boards';

const SIZE = 400;
const geometry = boardGeometry(SIZE);

function touchAt(cell: Cell) {
  const center = bubbleCenter(geometry, cell.x, cell.y);
  return { nativeEvent: { locationX: center.x, locationY: center.y } };
}

function mouseAt(cell: Cell, buttons = 0) {
  const center = bubbleCenter(geometry, cell.x, cell.y);
  return { nativeEvent: { pointerType: 'mouse', buttons, offsetX: center.x, offsetY: center.y } };
}

function surface() {
  return screen.getByTestId('blubbels-board-surface');
}

describe('BlubbelsBoard drawing', () => {
  it('draws one circle per bubble', () => {
    const state = newGame(createRng(1), { animate: false });
    render(<BlubbelsBoard state={state} selection={[]} size={SIZE} />);

    expect(screen.UNSAFE_getAllByType(Circle)).toHaveLength(121);
    expect(screen.getByTestId('blubbels-board').props.accessibilityLabel).toBe(
      'Blubbels board, score 0',
    );
  });

  it('waits for its layout when no size is given, then fills the largest square', () => {
    const state = newGame(createRng(1), { animate: false });
    render(<BlubbelsBoard state={state} selection={[]} />);
    expect(screen.UNSAFE_queryAllByType(Circle)).toHaveLength(0);

    fireEvent(screen.getByTestId('blubbels-board'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 500, height: 320 } },
    });

    const circles = screen.UNSAFE_getAllByType(Circle);
    expect(circles).toHaveLength(121);
    const small = boardGeometry(320);
    expect(circles[0].props.r).toBe(small.bubble / 2);
  });

  it('shows the selection with a dotted outline and its points', () => {
    const state = nearlyFinishedGame();
    const selection = selectionAt(state.grid, LAST_PAIR);
    render(<BlubbelsBoard state={state} selection={selection} size={SIZE} />);

    const outline = screen.UNSAFE_getByType(Path);
    expect(outline.props.stroke).toBe('#ff0000');
    expect(outline.props.strokeLinecap).toBe('round');
    expect(outline.props.strokeDasharray).toEqual(expect.any(String));
    const texts = screen.UNSAFE_getAllByType(SvgText).map((node) => node.props.children);
    expect(texts).toEqual(['4']);
    expect(screen.getByTestId('blubbels-board').props.accessibilityLabel).toBe(
      'Blubbels board, score 0, 2 bubbles selected for 4 points',
    );
  });

  it('draws the score badge only when asked to', () => {
    const state = { ...nearlyFinishedGame(), score: 123 };
    const { rerender } = render(<BlubbelsBoard state={state} selection={[]} size={SIZE} />);
    expect(screen.UNSAFE_queryAllByType(SvgText)).toHaveLength(0);

    rerender(<BlubbelsBoard state={state} selection={[]} size={SIZE} showScore />);

    expect(screen.UNSAFE_getByType(SvgText).props.children).toBe('Score: 123');
  });

  it('draws a pop effect for every popped bubble: a quick bright swell, then only the ring', () => {
    const popped = (progress: number) => ({
      ...nearlyFinishedGame(),
      popped: [{ id: 999, color: 3 as const, x: 1, y: 1, progress }],
    });
    const { rerender } = render(<BlubbelsBoard state={popped(0.1)} selection={[]} size={SIZE} />);

    // 121 bubbles, then the swelling bubble and its ring.
    let circles = screen.UNSAFE_getAllByType(Circle);
    expect(circles).toHaveLength(123);
    const swell = circles.find(
      (circle) => circle.props.r > geometry.bubble / 2 && !circle.props.stroke,
    );
    expect(swell?.props.opacity).toBeGreaterThan(0.9);
    expect(swell?.props.r).toBeLessThan(geometry.bubble * 0.7);

    rerender(<BlubbelsBoard state={popped(0.5)} selection={[]} size={SIZE} />);

    circles = screen.UNSAFE_getAllByType(Circle);
    expect(circles).toHaveLength(122);
    const ring = circles.find((circle) => circle.props.stroke === '#ff0000');
    expect(ring?.props.opacity).toBe(0.5);
    expect(ring?.props.r).toBeGreaterThan(geometry.bubble / 2);
  });
});

describe('BlubbelsBoard input', () => {
  it('reports a touch as a press on the cell under the finger', () => {
    const onCellPress = jest.fn();
    const onCellClick = jest.fn();
    render(
      <BlubbelsBoard
        state={nearlyFinishedGame()}
        selection={[]}
        size={SIZE}
        onCellPress={onCellPress}
        onCellClick={onCellClick}
      />,
    );

    fireEvent(surface(), 'responderRelease', touchAt({ x: 4, y: 7 }));

    expect(onCellPress).toHaveBeenCalledWith({ x: 4, y: 7 });
    expect(onCellClick).not.toHaveBeenCalled();
  });

  it('reports a press off the bubbles as null', () => {
    const onCellPress = jest.fn();
    render(
      <BlubbelsBoard
        state={nearlyFinishedGame()}
        selection={[]}
        size={SIZE}
        onCellPress={onCellPress}
      />,
    );

    fireEvent(surface(), 'responderRelease', { nativeEvent: { locationX: 2, locationY: 2 } });

    expect(onCellPress).toHaveBeenCalledWith(null);
  });

  it('reports mouse moves without a button as hover and a mouse release as a click', () => {
    const onCellHover = jest.fn();
    const onCellClick = jest.fn();
    const onCellPress = jest.fn();
    render(
      <BlubbelsBoard
        state={nearlyFinishedGame()}
        selection={[]}
        size={SIZE}
        onCellHover={onCellHover}
        onCellClick={onCellClick}
        onCellPress={onCellPress}
      />,
    );

    fireEvent(surface(), 'pointerMove', mouseAt({ x: 2, y: 3 }));
    fireEvent(surface(), 'pointerMove', mouseAt({ x: 5, y: 5 }, 1));
    fireEvent(surface(), 'pointerMove', {
      nativeEvent: { ...mouseAt({ x: 6, y: 6 }).nativeEvent, pointerType: 'touch' },
    });
    fireEvent(surface(), 'pointerDown', mouseAt({ x: 2, y: 3 }, 1));
    fireEvent(surface(), 'responderRelease', touchAt({ x: 2, y: 3 }));

    expect(onCellHover).toHaveBeenCalledTimes(1);
    expect(onCellHover).toHaveBeenCalledWith({ x: 2, y: 3 });
    expect(onCellClick).toHaveBeenCalledWith({ x: 2, y: 3 });
    expect(onCellPress).not.toHaveBeenCalled();
  });

  it('counts a tap on the points badge as a tap on the selection, even over another bubble', () => {
    const state = lShapedGame();
    const selection = selectionAt(state.grid, L_SHAPE[0]);
    const badge = selectionBadge(geometry, state.grid, selection);
    if (badge === null) throw new Error('no badge');
    const onBadge = {
      nativeEvent: { locationX: badge.x + badge.width / 2, locationY: badge.y + badge.height / 2 },
    };
    const onCellPress = jest.fn();
    const onCellClick = jest.fn();
    render(
      <BlubbelsBoard
        state={state}
        selection={selection}
        size={SIZE}
        onCellPress={onCellPress}
        onCellClick={onCellClick}
      />,
    );

    fireEvent(surface(), 'responderRelease', onBadge);
    // A mouse click stays strict: it goes to the bubble under the pointer, as hover would.
    fireEvent(surface(), 'pointerDown', { nativeEvent: { pointerType: 'mouse', buttons: 1 } });
    fireEvent(surface(), 'responderRelease', onBadge);

    expect(onCellPress).toHaveBeenCalledWith(selection[0]);
    expect(onCellClick).toHaveBeenCalledWith(L_OUTSIDE);
  });

  it('ignores input while disabled', () => {
    const onCellPress = jest.fn();
    const onCellHover = jest.fn();
    render(
      <BlubbelsBoard
        state={nearlyFinishedGame()}
        selection={[]}
        size={SIZE}
        disabled
        onCellPress={onCellPress}
        onCellHover={onCellHover}
      />,
    );

    fireEvent(surface(), 'responderRelease', touchAt({ x: 1, y: 1 }));
    fireEvent(surface(), 'pointerMove', mouseAt({ x: 1, y: 1 }));

    expect(onCellPress).not.toHaveBeenCalled();
    expect(onCellHover).not.toHaveBeenCalled();
  });
});
