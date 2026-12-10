/**
 * @fileoverview The size of a view, from onLayout. Until the first layout it falls back to the
 * window size, so the first frame (and tests, where onLayout never fires) still render sensibly.
 */
import { useCallback, useState } from 'react';
import { type LayoutChangeEvent, useWindowDimensions } from 'react-native';
import type { Size } from './layout';

export interface ContainerSize {
  size: Size;
  onLayout: (event: LayoutChangeEvent) => void;
}

export function useContainerSize(): ContainerSize {
  const windowSize = useWindowDimensions();
  const [measured, setMeasured] = useState<Size | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setMeasured((previous) =>
      previous !== null && previous.width === width && previous.height === height
        ? previous
        : { width, height },
    );
  }, []);
  return { size: measured ?? { width: windowSize.width, height: windowSize.height }, onLayout };
}
