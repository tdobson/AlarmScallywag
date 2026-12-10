/**
 * @fileoverview The More options button keeps to the top right corner of the art.
 */
import { BAR_MENU_ANCHOR, MENU_INSET, menuAnchor } from './menu-anchor';

describe('menuAnchor', () => {
  it('uses the corner of the card when it is upright (the art fills it)', () => {
    expect(menuAnchor({ width: 412, height: 827 })).toEqual({ top: MENU_INSET, right: MENU_INSET });
  });

  it('moves down onto the art when a wide card is letterboxed top and bottom', () => {
    // 1280 x 712: the 800 x 424 art scales by 1.6 to 1280 x 678.4, 16.8 px above and below.
    const anchor = menuAnchor({ width: 1280, height: 712 });
    expect(anchor.right).toBeCloseTo(MENU_INSET);
    expect(anchor.top).toBeCloseTo(16.8 + MENU_INSET);
  });

  it('moves in onto the art when a wide card is letterboxed left and right', () => {
    // 1600 x 424: the art keeps its size, centred with 400 px either side.
    const anchor = menuAnchor({ width: 1600, height: 424 });
    expect(anchor.top).toBeCloseTo(MENU_INSET);
    expect(anchor.right).toBeCloseTo(400 + MENU_INSET);
  });

  it('sits in the top bar of the alarm settings page, whatever the card', () => {
    expect(menuAnchor({ width: 1600, height: 424 }, true)).toEqual(BAR_MENU_ANCHOR);
  });
});
