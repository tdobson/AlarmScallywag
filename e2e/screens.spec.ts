import { expect, type Locator, test } from '@playwright/test';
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

  const snooze = page.getByRole('button', { name: /Snooze time/ });
  await expect(snooze).toContainText('10 minutes');
  await snooze.click();
  await page.getByRole('button', { name: 'Increase snooze time' }).click();
  await expect(page.getByTestId('snooze-time-dialog-input')).toHaveValue('11');
  await page.getByTestId('snooze-time-dialog-ok').click();
  await expect(snooze).toContainText('11 minutes');
  const vibration = page.getByRole('switch', { name: /Vibration/ });
  await expect(vibration).not.toBeChecked();
  await vibration.click();
  await expect(vibration).toBeChecked();
  await waitForSave(
    page,
    (data) => data.settings?.snoozeTimeMin === 11 && data.settings?.useVibration === true,
  );

  // Plain static servers only know '/', so reload from there rather than from /settings.
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await expect(page.getByTestId('snooze-time')).toContainText('11 minutes');
  await expect(page.getByRole('switch', { name: /Vibration/ })).toBeChecked();
});

test('a number dialog takes a typed value and refuses one out of range', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await page.getByTestId('volume').click();
  const input = page.getByTestId('volume-dialog-input');
  await expect(input).toHaveValue('80');

  await input.fill('120');
  await expect(page.getByTestId('volume-dialog-hint')).toHaveText(
    'Enter a whole number from 0 to 100.',
  );
  await expect(page.getByTestId('volume-dialog-ok')).toBeDisabled();
  await input.fill('65');
  await input.press('Enter');

  await expect(page.getByTestId('volume')).toContainText('65%');
  await waitForSave(page, (data) => data.settings?.maxVolumePct === 65);
});

test('a dialog opens with the focus in it and Escape closes it', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await page.getByTestId('snooze-time').click();
  const input = page.getByTestId('snooze-time-dialog-input');
  await expect(input).toBeFocused();
  await page.keyboard.type('15');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('snooze-time-dialog')).toHaveCount(0);
  await expect(page.getByTestId('snooze-time')).toContainText('10 minutes');

  await page.getByTestId('sound').click();
  await expect(page.getByTestId('sound-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('sound-dialog')).toHaveCount(0);
});

test('the alarm sound is picked in a dialog of choices', async ({ page }) => {
  await openHome(page);
  await chooseMenu(page, 'menu-settings');
  await page.getByTestId('sound').click();
  await expect(page.getByRole('radio', { name: /Classic alarm/ })).toBeChecked();
  // Browsers have no phone alarm tone.
  await expect(page.getByRole('radio', { name: /Phone's alarm tone/ })).toBeDisabled();
  await page.getByTestId('sound-cancel').click();
  await expect(page.getByTestId('sound-dialog')).toHaveCount(0);
  await expect(page.getByTestId('sound')).toContainText('Classic alarm');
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

test('a star in Previous times makes a time a favourite', async ({ page }) => {
  await seedAppData(page, { history: { used: { '06:45': 3, '08:15': 1 }, favorites: [] } });
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-history').click();
  await expect(page.getByTestId('history-favorites-empty')).toBeVisible();

  await page.getByRole('button', { name: 'Add 08:15 to favourites' }).click();

  await expect(page.getByTestId('history-favorites-08:15')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove 08:15 from favourites' })).toHaveCount(2);
  await waitForSave(page, (data) => data.history?.favorites?.includes('08:15') === true);
});

test('the rows and buttons of Previous times are full touch targets', async ({ page }) => {
  await seedAppData(page, { history: { used: { '06:45': 3 }, favorites: [] } });
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-history').click();

  for (const id of ['history-used-06:45', 'history-used-06:45-star', 'history-used-06:45-more']) {
    const box = await page.getByTestId(id).boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(48);
    expect(box?.height).toBeGreaterThanOrEqual(48);
  }
});

test("the editor's Alarm type sets that alarm's type, kept on Save", async ({ page }) => {
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-alarm-type').click();
  await expect(page.getByTestId('alarm-type-screen')).toBeVisible();

  await page.getByRole('radio', { name: /Normal/ }).click();
  await expect(page.getByRole('radio', { name: /Normal/ })).toBeChecked();
  await expect(page.getByTestId('shared-note')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByTestId('editor-alarm-type')).toContainText('Normal');
  await saveAlarm(page);

  await expect(page.getByTestId('alarm-card-alarm-1')).toContainText('Normal');
  await waitForSave(
    page,
    (data) => data.alarms?.[0]?.module === 'normal' && data.settings?.defaultModule === 'blubbels',
  );
});

test('the type settings say they apply to every alarm, and one game stays on', async ({ page }) => {
  await seedAppData(page, { settings: { games: ['plop'] } });
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  await page.getByTestId('editor-alarm-type').click();

  await expect(page.getByTestId('shared-note')).toHaveText('These apply to every alarm.');
  const plop = page.getByRole('switch', { name: /Plop/ });
  await expect(plop).toBeChecked();
  await plop.click();
  await expect(page.getByText('One game always stays on.')).toBeVisible();
  await expect(plop).toBeChecked();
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

test('every screen has the same top bar as Home', async ({ page }) => {
  const look = (title: Locator) =>
    title.evaluate((node) => {
      const style = getComputedStyle(node);
      return `${style.fontFamily} ${style.fontSize} ${style.fontWeight}`;
    });
  await openHome(page);
  const home = await look(
    page.getByTestId('appbar-content-title-text').filter({ hasText: 'Wakeypop' }),
  );
  await chooseMenu(page, 'menu-settings');
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  const settings = page.getByTestId('appbar-content-title-text').filter({ hasText: 'Settings' });
  expect(await look(settings)).toBe(home);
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
