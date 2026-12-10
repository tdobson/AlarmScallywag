/**
 * @fileoverview Native no-op. The web version (useHiddenFace.web.ts) makes the hidden FlipCard
 * face inert; on Android and iOS importantForAccessibility already hides it. Do not touch DOM
 * globals here: React Native 0.86 defines a DOM-like HTMLElement but no `document`.
 */
import type { RefObject } from 'react';
import type { View } from 'react-native';

export function useHiddenFace(
  _front: RefObject<View | null>,
  _back: RefObject<View | null>,
  _flipped: boolean,
): void {}
