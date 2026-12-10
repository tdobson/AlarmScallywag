import { expect, test } from '@playwright/test';
import { chooseMenu, flipToBack, openHome, seedAppData, toggleAlarm } from './helpers';

test('Test alarm opens the Ring screen, and Stop goes back home', async ({ page }) => {
  // The game alarm picks a game at random: keep only Blubbels on so the test knows which.
  await seedAppData(page, { settings: { games: ['blubbels'] } });
  await openHome(page);
  await chooseMenu(page, 'menu-test');

  await expect(page.getByTestId('ring-screen')).toBeVisible();
  await expect(page.getByTestId('ring-test-tag')).toBeVisible();
  await expect(page.getByTestId('ring-blubbels')).toBeVisible();

  await page.getByTestId('ring-stop').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await expect(page.getByTestId('ring-screen')).toHaveCount(0);
});

test('with only Plop switched on, the game alarm plays Plop', async ({ page }) => {
  await seedAppData(page, { settings: { games: ['plop'] } });
  await openHome(page);
  await chooseMenu(page, 'menu-test');

  await expect(page.getByTestId('ring-plop')).toBeVisible();
  await expect(page.getByTestId('score-bar-info')).toHaveText('Left: 85');
  await expect(page.getByTestId('ring-blubbels')).toHaveCount(0);
});

test.describe('a real alarm', () => {
  // December in London is UTC, so the fake clock below is 06:58:30 on the page's wall clock.
  test.use({ timezoneId: 'Europe/London' });

  test('rings at its time with the Blubbels game', async ({ page }) => {
    await seedAppData(page, { settings: { games: ['blubbels'] } });
    await page.clock.install({ time: Date.UTC(2026, 11, 10, 6, 58, 30) });
    await openHome(page);
    await flipToBack(page);

    // The default alarm time is 07:00, a minute and a half away.
    await toggleAlarm(page);
    await expect(page.getByTestId('until-alarm')).toContainText('Rings in');
    await expect(page.getByTestId('ring-screen')).toHaveCount(0);

    await page.clock.fastForward('02:00');

    await expect(page.getByTestId('ring-screen')).toBeVisible();
    await expect(page.getByTestId('ring-title')).toHaveText('Alarm');
    await expect(page.getByTestId('ring-blubbels')).toBeVisible();
    await expect(page.getByTestId('ring-test-tag')).toHaveCount(0);
    // A real Blubbels alarm has no Stop until the game is won or the alarm gives up.
    await expect(page.getByTestId('ring-stop')).toHaveCount(0);
  });
});
