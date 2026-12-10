/**
 * @fileoverview Draws a control that only decorates a row which already speaks for it (the Switch
 * of a switch row, the circle of a radio row). Screen readers skip it, and in the browser it is
 * inert, so it is not a second Tab stop and a click on it reaches the row underneath.
 * react-native-web ignores importantForAccessibility, hence the attribute set through the ref.
 */
import { type ReactNode, useEffect, useRef } from 'react';
import { View } from 'react-native';

export interface A11yHiddenProps {
  children: ReactNode;
}

export function A11yHidden({ children }: A11yHiddenProps) {
  const ref = useRef<View>(null);
  useEffect(() => {
    const node: unknown = ref.current;
    if (typeof HTMLElement !== 'undefined' && node instanceof HTMLElement) {
      node.inert = true;
    }
  }, []);
  return (
    <View
      ref={ref}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      {children}
    </View>
  );
}
