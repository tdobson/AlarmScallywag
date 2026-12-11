#!/usr/bin/env node
/**
 * @fileoverview Renders the app icon PNGs that app.json points at from the SVG sources in
 * assets/icon/, with Playwright's Chromium (a dev dependency). Run `npm run gen:icons` after
 * changing an SVG, then look at the results.
 *
 *   assets/icon.png                     1024, icon.svg
 *   assets/android-icon-foreground.png  1024, foreground.svg (the 108 unit canvas, full size)
 *   assets/android-icon-background.png  1024, background.svg
 *   assets/android-icon-monochrome.png  1024, monochrome.svg
 *   assets/splash-icon.png              1024, foreground.svg on transparent
 *   assets/favicon.png                  48, background and foreground on a rounded tile, cropped
 *                                       to the clock. No ringing arcs: they turn to specks there.
 *
 * The icon art is our own, CC0 1.0 (see CREDITS.md).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = join(ROOT, 'assets/icon');
const BIG = 1024;
const FAVICON = 48;

/** The part of the 108 unit grid the favicon shows (the clock reaches 33 units from the centre). */
const FAVICON_CROP = { x: 19, y: 19, size: 70, radius: 14 };

const dataUri = (name) =>
  `data:image/svg+xml;base64,${readFileSync(join(SOURCES, name)).toString('base64')}`;

const image = (name, size) => `<img src="${dataUri(name)}" width="${size}" height="${size}">`;

function favicon(size) {
  const { x, y, size: crop, radius } = FAVICON_CROP;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"
      viewBox="${x} ${y} ${crop} ${crop}">
    <defs><clipPath id="tile"><rect x="${x}" y="${y}" width="${crop}" height="${crop}"
      rx="${radius}"/></clipPath></defs>
    <g clip-path="url(#tile)">
      <image href="${dataUri('background.svg')}" width="108" height="108"/>
      <image href="${dataUri('foreground.svg')}" width="108" height="108"/>
    </g>
  </svg>`;
}

const OUTPUTS = [
  { file: 'icon.png', size: BIG, markup: image('icon.svg', BIG) },
  { file: 'android-icon-foreground.png', size: BIG, markup: image('foreground.svg', BIG) },
  { file: 'android-icon-background.png', size: BIG, markup: image('background.svg', BIG) },
  { file: 'android-icon-monochrome.png', size: BIG, markup: image('monochrome.svg', BIG) },
  { file: 'splash-icon.png', size: BIG, markup: image('foreground.svg', BIG) },
  { file: 'favicon.png', size: FAVICON, markup: favicon(FAVICON) },
];

const page = (output) => `<!doctype html>
<html><body style="margin:0;background:transparent">
  <div id="icon" style="width:${output.size}px;height:${output.size}px;line-height:0">
    ${output.markup}
  </div>
</body></html>`;

const browser = await chromium.launch({ timeout: 180_000 });
try {
  const tab = await browser.newPage({
    deviceScaleFactor: 1,
    viewport: { width: BIG, height: BIG },
  });
  tab.setDefaultTimeout(180_000);
  for (const output of OUTPUTS) {
    await tab.setContent(page(output));
    await tab.waitForLoadState('load');
    const path = join(ROOT, 'assets', output.file);
    await tab.locator('#icon').screenshot({ path, omitBackground: true });
    console.log(`assets/${output.file} (${output.size} x ${output.size})`);
  }
} finally {
  await browser.close();
}
