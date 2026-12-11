/**
 * @fileoverview A right click in a browser, for the rows and cards that offer more on a long press:
 * react-native-web passes onContextMenu through to the element, but React Native's types do not
 * know it, so it is added as a plain object on the web only.
 */
import { Platform } from 'react-native';

/** The DOM's contextmenu event, as far as it is used here. */
interface ContextMenuEvent {
  preventDefault: () => void;
}

/** Props for a View: on the web, a right click calls `open` instead of the browser's menu. */
export function contextMenuProps(open: () => void): object {
  if (Platform.OS !== 'web') {
    return {};
  }
  return {
    onContextMenu: (event: ContextMenuEvent) => {
      event.preventDefault();
      open();
    },
  };
}
