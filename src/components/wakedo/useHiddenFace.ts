/**
 * @fileoverview Keeps the hidden face of the FlipCard out of reach in the browser.
 * react-native-web ignores importantForAccessibility and accessibilityElementsHidden, so the
 * hidden face gets the `inert` attribute (no Tab stops, no clicks, not read out). When a flip
 * happens while focus is on the face that turns away, focus moves to the first control of the
 * face that turns towards you. On native the nodes are not DOM elements and this does nothing.
 */
import { type RefObject, useEffect } from 'react';
import type { View } from 'react-native';

const FOCUSABLE = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

function asElement(node: unknown): HTMLElement | null {
  if (typeof HTMLElement === 'undefined' || !(node instanceof HTMLElement)) {
    return null;
  }
  return node;
}

export function useHiddenFace(
  front: RefObject<View | null>,
  back: RefObject<View | null>,
  flipped: boolean,
): void {
  useEffect(() => {
    const frontNode = asElement(front.current);
    const backNode = asElement(back.current);
    if (frontNode === null || backNode === null) {
      return;
    }
    const [shown, hidden] = flipped ? [backNode, frontNode] : [frontNode, backNode];
    const hadFocus = hidden.contains(document.activeElement);
    hidden.inert = true;
    shown.inert = false;
    if (hadFocus) {
      shown.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }
  }, [front, back, flipped]);
}
