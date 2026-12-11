import { expect, test } from '@playwright/test';
import {
  alarmTimeInput,
  cardSwitch,
  chooseMenu,
  openAlarm,
  openHome,
  openNewAlarm,
  saveAlarm,
  seedAppData,
  toggleCard,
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

test('Previous times lists the alarm time that was switched on', async ({ page }) => {
  await openHome(page);
  await toggleCard(page, '07:00 alarm');
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-history').click();

  await expect(page.getByTestId('history-screen')).toBeVisible();
  await expect(page).toHaveTitle(/Previous times/);
  await expect(page.getByTestId('history-used-07:00')).toBeVisible();
});

test('a time picked in Previous times goes on the alarm being edited', async ({ page }) => {
  await seedAppData(page, { history: { used: { '06:45': 3 }, favorites: [] } });
  await openHome(page);
  await expect(cardSwitch(page, '07:00 alarm')).toHaveAttribute('aria-checked', 'false');
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-history').click();

  await page.getByTestId('history-used-06:45').click();

  await expect(page.getByTestId('alarm-editor')).toBeVisible();
  await expect(alarmTimeInput(page)).toHaveValue('06:45');
  await saveAlarm(page);
  await expect(cardSwitch(page, '06:45 alarm')).toHaveAttribute('aria-checked', 'true');
  await waitForSave(page, (data) => data.alarms?.[0]?.time?.minutes === 45);
});

test('a right click on a time in Previous times offers Remove', async ({ page }) => {
  await seedAppData(page, { history: { used: { '06:45': 3, '08:15': 1 }, favorites: [] } });
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-history').click();

  await page.getByTestId('history-used-08:15').click({ button: 'right' });
  await page.getByTestId('history-used-08:15-remove').click();

  await expect(page.getByTestId('history-used-08:15')).toHaveCount(0);
  await expect(page.getByTestId('history-used-06:45')).toBeVisible();
  await waitForSave(page, (data) => data.history?.used?.['08:15'] === undefined);
  await expect(page.getByTestId('history-screen')).toBeVisible();
});

test("the editor's Alarm type sets that alarm's type, kept on Save", async ({ page }) => {
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-alarm-type').click();
  await expect(page.getByTestId('alarm-type-screen')).toBeVisible();

  await page.getByTestId('module-normal').click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByTestId('editor-alarm-type')).toContainText('Normal');
  await saveAlarm(page);

  await expect(page.getByTestId('alarm-card-alarm-1')).toContainText('Normal');
  await waitForSave(
    page,
    (data) => data.alarms?.[0]?.module === 'normal' && data.settings?.defaultModule === 'blubbels',
  );
});

test('the default alarm type in Settings is the type new alarms start with', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await page.getByTestId('default-alarm-type').click();
  await expect(page).toHaveTitle(/Default alarm type/);
  await page.getByTestId('module-movement').click();
  await waitForSave(page, (data) => data.settings?.defaultModule === 'movement');

  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await openNewAlarm(page);
  await expect(page.getByTestId('editor-alarm-type')).toContainText('Movement');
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
  await expect(page).toHaveTitle(/Wakeypop/);
  await chooseMenu(page, 'menu-about');

  const about = page.getByTestId('about-screen');
  await expect(about).toBeVisible();
  await expect(page).toHaveTitle(/About Wakeypop/);
  await expect(about).toContainText('Wakeypop');
  await expect(about).toContainText('based on EvilAlarm');
  await expect(about).toContainText('Christian Pulvermacher');
  await expect(about).toContainText('Olli Savolainen (pilpi)');
  await expect(about).toContainText('drawn for this app');
  await expect(about).not.toContainText('Qt clocks');
  await expect(about).toContainText('GPL-2.0-or-later');
  await expect(about).toContainText('keep their own licences');
  await expect(page.getByTestId('about-gpl')).toBeVisible();
  await expect(page.getByTestId('about-upstream')).toBeVisible();
});
