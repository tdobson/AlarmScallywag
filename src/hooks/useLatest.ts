/**
 * @fileoverview Keeps the latest props in a ref, for gesture handlers that are created once
 * (a PanResponder must not be recreated in the middle of a drag).
 */
import { type RefObject, useLayoutEffect, useRef } from 'react';

export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
