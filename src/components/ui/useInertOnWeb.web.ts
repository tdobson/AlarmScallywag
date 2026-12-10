/**
 * @fileoverview Web: sets the `inert` attribute on the view, because react-native-web ignores
 * importantForAccessibility. Inert means no Tab stop, not read out, and clicks pass through.
 */
import { type RefObject, useEffect } from 'react';
import type { View } from 'react-native';

export function useInertOnWeb(ref: RefObject<View | null>): void {
  useEffect(() => {
    const node: unknown = ref.current;
    if (node instanceof HTMLElement) {
      node.inert = true;
    }
  }, [ref]);
}
