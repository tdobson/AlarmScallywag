/**
 * @fileoverview Responsive layout of the Wakedo faces.
 */
import {
  BACK_PORTRAIT,
  backPortraitMetrics,
  fitArtboard,
  frontPortraitMetrics,
  layoutMode,
} from './layout';

const PHONES = [
  { width: 412, height: 915 },
  { width: 360, height: 640 },
  { width: 320, height: 480 },
  { width: 800, height: 1280 },
];

describe('layoutMode', () => {
  it('uses the original layout when the container is wide', () => {
    expect(layoutMode({ width: 915, height: 412 })).toBe('landscape');
    expect(layoutMode({ width: 1280, height: 720 })).toBe('landscape');
  });

  it('stacks on phones held upright and squarish boxes', () => {
    expect(layoutMode({ width: 412, height: 915 })).toBe('portrait');
    expect(layoutMode({ width: 600, height: 560 })).toBe('portrait');
  });
});

describe('fitArtboard', () => {
  it('scales the 800 x 424 artboard to fit and centres it', () => {
    const fit = fitArtboard({ width: 1600, height: 1000 });
    expect(fit.scale).toBe(2);
    expect(fit).toMatchObject({ width: 1600, height: 848, left: 0, top: 76 });
  });

  it('letterboxes left and right when the container is very wide', () => {
    const fit = fitArtboard({ width: 2000, height: 424 });
    expect(fit.scale).toBe(1);
    expect(fit.left).toBe(600);
  });
});

describe('frontPortraitMetrics', () => {
  it.each(PHONES)('fits the clock and the time text in $width x $height', (size) => {
    const m = frontPortraitMetrics(size);
    expect(320 * m.clockScale).toBeLessThanOrEqual(size.width);
    expect(424 * m.clockScale + 177 * m.textScale).toBeLessThan(size.height);
    expect(m.textScale).toBeLessThanOrEqual(m.clockScale + 1e-9);
  });

  it('makes the clock big on a phone', () => {
    expect(320 * frontPortraitMetrics({ width: 412, height: 915 }).clockScale).toBeGreaterThan(330);
  });
});

describe('backPortraitMetrics', () => {
  it.each(PHONES)('fits the settings column in $width x $height', (size) => {
    const m = backPortraitMetrics(size);
    expect(m.left).toBeGreaterThanOrEqual(0);
    expect(m.left + BACK_PORTRAIT.contentWidth * m.scale).toBeLessThanOrEqual(size.width);
    expect(m.top).toBeGreaterThan(0);
  });
});
