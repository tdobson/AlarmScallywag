/**
 * @fileoverview Where the More options button sits: in the top right corner of the art, not of
 * the screen. A wide card letterboxes the original 800 x 424 layout (see fitArtboard), so there
 * the corner is moved in by the letterbox, and the button never hangs off the edge of the art.
 */
import { fitArtboard, layoutMode, type Size } from '@/components/wakedo/layout';

/** Gap between the button and the corner of the art. */
export const MENU_INSET = 6;

export interface MenuAnchor {
  top: number;
  right: number;
}

export function menuAnchor(card: Size): MenuAnchor {
  if (layoutMode(card) === 'portrait') {
    return { top: MENU_INSET, right: MENU_INSET };
  }
  const fit = fitArtboard(card);
  return { top: fit.top + MENU_INSET, right: fit.left + MENU_INSET };
}
