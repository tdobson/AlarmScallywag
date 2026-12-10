import { expect, test } from '@playwright/test';
import {
  alarmSwitch,
  alarmTimeInput,
  chooseMenu,
  flipToBack,
  flipToFront,
  openHome,
  seedAppData,
  toggleAlarm,
  waitForSave,
} from './helpers';

test('a settings change is kept across a reload', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await expect(page.getByTestId('settings-screen')).toBeVisible();

  const snooze = page.getByTestId('snooze-time-input');
  const before = Number(await snooze.inputValue());
  await page.getByTestId('snooze-time-plus').click();
  await expect(snooze).toHaveValue(String(before + 1));
  const vibration = page.getByRole('switch', { name: 'Enable vibration' });
  await expect(vibration).not.toBeChecked();
  await vibration.click();
  await expect(vibration).toBeChecked();
  await waitForSave(
    page,
    (data) => data.settings?.snoozeTimeMin === before + 1 && data.settings?.useVibration === true,
  );

  // Plain static servers only know '/', so reload from there rather than from /settings.
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await expect(page.getByTestId('snooze-time-input')).toHaveValue(String(before + 1));
  await expect(page.getByRole('switch', { name: 'Enable vibration' })).toBeChecked();
});

test('History lists the alarm time that was switched on', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);
  await toggleAlarm(page);
  await page.getByTestId('link-history').click();

  await expect(page.getByTestId('history-screen')).toBeVisible();
  await expect(page.getByTestId('history-used-07:00')).toBeVisible();
});

test('tapping an older time in History switches the alarm on at that time', async ({ page }) => {
  await seedAppData(page, { history: { used: { '06:45': 3 }, favorites: [] } });
  await openHome(page);
  await flipToBack(page);
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('link-history').click();

  await page.getByTestId('history-used-06:45').click();

  await expect(page.getByTestId('home-screen')).toBeVisible();
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(alarmTimeInput(page)).toHaveValue('06:45');
  await flipToFront(page);
  await expect(page.getByTestId('clock-alarm-at')).toHaveText('Alarm at 06:45');
});

test('a right click on a time in History offers Remove', async ({ page }) => {
  await seedAppData(page, { history: { used: { '06:45': 3, '08:15': 1 }, favorites: [] } });
  await openHome(page);
  await flipToBack(page);
  await page.getByTestId('link-history').click();

  await page.getByTestId('history-used-08:15').click({ button: 'right' });
  await page.getByTestId('history-used-08:15-remove').click();

  await expect(page.getByTestId('history-used-08:15')).toHaveCount(0);
  await expect(page.getByTestId('history-used-06:45')).toBeVisible();
  await waitForSave(page, (data) => data.history?.used?.['08:15'] === undefined);
  await expect(page.getByTestId('history-screen')).toBeVisible();
});

test('the header back button is a full touch target', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-about');
  const back = page.getByRole('button', { name: 'Go back' });
  const box = await back.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
});

test('About shows the credits and the licence', async ({ page }) => {
  await openHome(page);
  await expect(page).toHaveTitle(/AlarmScallywag/);
  await chooseMenu(page, 'menu-about');

  const about = page.getByTestId('about-screen');
  await expect(about).toBeVisible();
  await expect(page).toHaveTitle(/About AlarmScallywag/);
  await expect(about).toContainText('AlarmScallywag');
  await expect(about).toContainText('based on EvilAlarm');
  await expect(about).toContainText('Christian Pulvermacher');
  await expect(about).toContainText('Olli Savolainen (pilpi)');
  await expect(about).toContainText('Douglas Sprott, CC BY-NC 2.0');
  await expect(about).toContainText('GPL-2.0-or-later');
  await expect(about).toContainText('keep their own licences');
  await expect(page.getByTestId('about-gpl')).toBeVisible();
  await expect(page.getByTestId('about-upstream')).toBeVisible();
});
