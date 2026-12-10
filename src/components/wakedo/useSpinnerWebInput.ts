/**
 * @fileoverview Mouse wheel and arrow keys for a TimeSpinner. Web only (see the .web.ts file);
 * on Android the spinner is driven by touch and accessibility actions.
 */
import type { RefObject } from 'react';
import type { View } from 'react-native';

export function useSpinnerWebInput(
  _ref: RefObject<View | null>,
  _step: (delta: number) => void,
): void {}
