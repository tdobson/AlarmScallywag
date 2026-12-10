import { expect, type Page, test } from '@playwright/test';
import { chooseMenu, openHome } from './helpers';

const GRID_SIZE = 11;

/** The centre of cell (column, row) in page pixels, with the board maths of board-geometry.ts. */
async function cellCentres(page: Page): Promise<{ x: number; y: number }[]> {
  const box = await page.getByTestId('blubbels-board-surface').boundingBox();
  if (box === null) {
    throw new Error('The Blubbels board is not on screen');
  }
  const size = Math.floor(Math.min(box.width, box.height));
  const margin = Math.floor(size / 70);
  const bubble = Math.floor((size - margin * (GRID_SIZE + 1)) / GRID_SIZE);
  const offset = Math.floor((size - margin * (GRID_SIZE + 1) - bubble * GRID_SIZE) / 2);
  const pitch = bubble + margin;
  const centre = (index: number) => offset + margin + index * pitch + bubble / 2;
  const cells: { x: number; y: number }[] = [];
  // Bottom row first: the board is full at the start, so every cell holds a bubble.
  for (let row = GRID_SIZE - 1; row >= 0; row--) {
    for (let column = 0; column < GRID_SIZE; column++) {
      cells.push({ x: box.x + centre(column), y: box.y + centre(row) });
    }
  }
  return cells;
}

/**
 * Pops the first cluster it finds. A mouse click both hovers (which selects the cluster under
 * the pointer) and clicks (which pops a selected cluster); a lone bubble does nothing.
 */
async function popSomething(page: Page): Promise<void> {
  const score = page.getByTestId('blubbels-score');
  for (const cell of await cellCentres(page)) {
    await page.mouse.move(cell.x, cell.y);
    await page.mouse.down();
    await page.mouse.up();
    if ((await score.textContent()) !== 'Score: 0') {
      return;
    }
  }
  throw new Error('Clicked every cell and nothing popped');
}

test('Play Blubbels opens the game and popping a cluster scores', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-play');

  await expect(page.getByTestId('play-screen')).toBeVisible();
  await expect(page.getByTestId('blubbels-score')).toHaveText('Score: 0');
  await expect(page.getByTestId('blubbels-board-surface')).toBeVisible();

  await popSomething(page);
  await expect(page.getByTestId('blubbels-score')).toHaveText(/^Score: [1-9]\d*$/);
});

test('Play Plop opens the game, previews a drop on hover and drops on a click', async ({
  page,
}) => {
  await openHome(page);
  await chooseMenu(page, 'menu-play-plop');

  await expect(page.getByTestId('plop-screen')).toBeVisible();
  await expect(page.getByTestId('blubbels-score')).toHaveText('Score: 0');
  await expect(page.getByTestId('score-bar-info')).toHaveText('Left: 85');
  const box = await page.getByTestId('plop-board-surface').boundingBox();
  if (box === null) {
    throw new Error('The Plop board is not on screen');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByTestId('plop-preview')).toBeVisible();
  await page.mouse.down();
  await page.mouse.up();

  await expect(page.getByTestId('score-bar-info')).toHaveText('Left: 84');
});
