/**
 * @fileoverview The transparent input surface over the Plop strip and board. Press to aim at a
 * column, slide to aim elsewhere, let go to drop; let go off the board to cancel. With a mouse on
 * the web, hovering aims too and a click drops.
 *
 * Positions while sliding come from pageX/pageY minus where the press started, because a
 * finger that leaves the surface no longer has a meaningful locationX.
 */
import { useLayoutEffect, useRef } from 'react';
import {
  type GestureResponderEvent,
  Platform,
  type PointerEvent,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { columnAtX, type PlopGeometry } from './plop-geometry';

export interface PlopSurfaceProps {
  geometry: PlopGeometry;
  /** Ignore all input (game over). */
  disabled?: boolean;
  /** Aiming at a column, or null when the pointer is off the board. */
  onAim: (column: number | null) => void;
  /** Let go over a column, or null off the board (cancel). */
  onRelease: (column: number | null) => void;
  testID?: string;
}

interface WebViewStyle extends ViewStyle {
  touchAction?: 'none';
  userSelect?: 'none';
}

const WEB_GAME_INPUT: WebViewStyle = { touchAction: 'none', userSelect: 'none', cursor: 'pointer' };
const PLATFORM_STYLE: ViewStyle = Platform.OS === 'web' ? WEB_GAME_INPUT : {};

interface Origin {
  x: number;
  y: number;
}

export function PlopSurface(props: PlopSurfaceProps) {
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const origin = useRef<Origin>({ x: 0, y: 0 });

  /** The column under a point on the surface, or null when the point is off it. */
  const columnAt = (x: number, y: number): number | null => {
    const { geometry } = latest.current;
    const inside = x >= 0 && y >= 0 && x <= geometry.width && y <= geometry.height;
    return inside ? columnAtX(geometry.board, x) : null;
  };

  const fromPage = (event: GestureResponderEvent): number | null => {
    const { pageX, pageY } = event.nativeEvent;
    return columnAt(pageX - origin.current.x, pageY - origin.current.y);
  };

  const onResponderGrant = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX, locationY } = event.nativeEvent;
    origin.current = { x: pageX - locationX, y: pageY - locationY };
    latest.current.onAim(columnAt(locationX, locationY));
  };

  const onResponderMove = (event: GestureResponderEvent) => {
    latest.current.onAim(fromPage(event));
  };

  const onResponderRelease = (event: GestureResponderEvent) => {
    latest.current.onRelease(fromPage(event));
  };

  const onPointerMove = (event: PointerEvent) => {
    const { pointerType, buttons, offsetX, offsetY } = event.nativeEvent;
    if (pointerType !== 'mouse' || buttons !== 0 || latest.current.disabled) return;
    latest.current.onAim(columnAt(offsetX, offsetY));
  };

  const onPointerLeave = (event: PointerEvent) => {
    if (event.nativeEvent.pointerType === 'mouse' && event.nativeEvent.buttons === 0) {
      latest.current.onAim(null);
    }
  };

  return (
    <View
      style={[StyleSheet.absoluteFill, PLATFORM_STYLE]}
      // An empty view may be flattened away on Android and then never gets a touch.
      collapsable={false}
      onStartShouldSetResponder={() => !latest.current.disabled}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onResponderGrant}
      onResponderMove={onResponderMove}
      onResponderRelease={onResponderRelease}
      onResponderTerminate={() => latest.current.onAim(null)}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      testID={props.testID}
    />
  );
}
