/**
 * @fileoverview Web: Escape closes a dialog while it is open, as a browser's own dialogs do. Paper's
 * dialogs only close on a click outside them.
 */
import { useEffect } from 'react';
import { useLatest } from '@/hooks/useLatest';

export function useEscapeOnWeb(visible: boolean, onEscape: () => void): void {
  const latest = useLatest(onEscape);
  useEffect(() => {
    if (!visible) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        latest.current();
      }
    };
    // Capture: react-native-web's TextInput stops every key event from bubbling.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [visible, latest]);
}
