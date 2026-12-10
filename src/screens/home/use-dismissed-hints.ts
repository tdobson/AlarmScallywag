/**
 * @fileoverview Hints on Home that were put away. Kept in memory for the session only: Home can
 * unmount (an alarm ringing replaces the whole stack) and the hint stays away, but a new start of
 * the app (or a reload of the tab) shows it again.
 */
import { useCallback, useState } from 'react';

const dismissed = new Set<string>();

export interface DismissedHints {
  isDismissed: (id: string) => boolean;
  dismiss: (id: string) => void;
}

export function useDismissedHints(): DismissedHints {
  const [, setVersion] = useState(0);
  const isDismissed = useCallback((id: string) => dismissed.has(id), []);
  const dismiss = useCallback((id: string) => {
    dismissed.add(id);
    setVersion((version) => version + 1);
  }, []);
  return { isDismissed, dismiss };
}

/** For tests: forget every dismissal. */
export function resetDismissedHints(): void {
  dismissed.clear();
}
