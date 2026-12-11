import { expect, test } from '@playwright/test';
import {
  chooseMenu,
  nextAlarmTitle,
  openHome,
  seedAlarm,
  seedAppData,
  toggleCard,
  waitForSave,
} from './helpers';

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

    // The default alarm time is 07:00, a minute and a half away.
    await toggleCard(page, '07:00 alarm');
    await expect(nextAlarmTitle(page)).toHaveText('Alarm in 2 minutes');
    await expect(page.getByTestId('next-alarm-when')).toHaveText('Today, 07:00');
    await expect(page.getByTestId('ring-screen')).toHaveCount(0);

    await page.clock.fastForward('02:00');

    await expect(page.getByTestId('ring-screen')).toBeVisible();
    await expect(page.getByTestId('ring-title')).toHaveText('Alarm');
    await expect(page.getByTestId('ring-label')).toHaveCount(0);
    await expect(page.getByTestId('ring-blubbels')).toBeVisible();
    await expect(page.getByTestId('ring-test-tag')).toHaveCount(0);
    // A real Blubbels alarm has no Stop until the game is won or the alarm gives up.
    await expect(page.getByTestId('ring-stop')).toHaveCount(0);
  });

  test('of several alarms, the one that is due rings with its own type', async ({ page }) => {
    await seedAppData(page, {
      settings: { defaultModule: 'blubbels' },
      alarms: [
        seedAlarm('late', 9, 0),
        // Every day at 07:00, a Normal alarm with a label.
        seedAlarm('daily', 7, 0, {
          repeatDays: [0, 1, 2, 3, 4, 5, 6],
          module: 'normal',
          label: 'Bins out',
        }),
      ],
    });
    await page.clock.install({ time: Date.UTC(2026, 11, 10, 6, 58, 30) });
    await openHome(page);
    await expect(page.getByTestId('next-alarm-when')).toHaveText('Today, 07:00');

    await page.clock.fastForward('02:00');

    await expect(page.getByTestId('ring-screen')).toBeVisible();
    await expect(page.getByTestId('ring-label')).toHaveText('Bins out');
    await expect(page.getByTestId('ring-blubbels')).toHaveCount(0);
    await page.getByTestId('ring-stop').click();

    // The daily alarm stays on for tomorrow; the 09:00 one is next.
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await expect(page.getByTestId('next-alarm-when')).toHaveText('Today, 09:00');
    await expect(page.getByTestId('alarm-card-daily')).toContainText('Normal');
    await waitForSave(page, (data) => data.alarms?.every((saved) => saved.enabled) === true);
  });
});
