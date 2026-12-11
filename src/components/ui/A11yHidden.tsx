/**
 * @fileoverview Draws a control that only decorates a row which already speaks for it (the Switch
 * of a switch row, the circle of a radio row). Screen readers skip it, and in the browser it is
 * inert, so it is not a second Tab stop and a click on it reaches the row underneath.
 * react-native-web ignores importantForAccessibility, hence useInertOnWeb.
 */
import { type ReactNode, useRef } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { useInertOnWeb } from './useInertOnWeb';

export interface A11yHiddenProps {
  children: ReactNode;
  /** The margins a List.Item hands its sides. */
  style?: StyleProp<ViewStyle>;
}

export function A11yHidden({ children, style }: A11yHiddenProps) {
  const ref = useRef<View>(null);
  useInertOnWeb(ref);
  return (
    <View
      ref={ref}
      style={style}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      {children}
    </View>
  );
}
