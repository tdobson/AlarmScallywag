import { expect, test } from '@playwright/test';
import {
  alarmSwitch,
  alarmTimeInput,
  flipToBack,
  flipToFront,
  LEGACY_DATA,
  openHome,
  toggleAlarm,
  waitForSave,
} from './helpers';

test('home shows the clock and turns over to the alarm settings', async ({ page }) => {
  await openHome(page);

  await expect(page.getByTestId('clock-time')).toHaveText(/^\d\d:\d\d$/);
  await expect(page.getByTestId('clock-no-alarm')).toHaveText('No alarm');

  await flipToBack(page);
  await expect(alarmTimeInput(page)).toHaveValue('07:00');
  await expect(alarmTimeInput(page)).toHaveAttribute('type', 'time');
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('until-alarm')).toHaveCount(0);
  await expect(page.getByTestId('link-history')).toBeVisible();
  await expect(page.getByTestId('link-alarm-type')).toContainText('Bubble game');

  await flipToFront(page);
  await expect(page.getByTestId('home-card-back')).toHaveCSS('pointer-events', 'none');
});

test('switching the alarm on shows the time left, and it survives a reload', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);

  await toggleAlarm(page);
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('until-alarm')).toContainText('Rings in');
  await waitForSave(page, (data) => data.alarms?.[0]?.enabled === true);

  await page.reload();
  await expect(page.getByTestId('clock-alarm-at')).toHaveText('Alarm at 07:00');
  await flipToBack(page);
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('until-alarm')).toContainText('Rings in');
});

test('a time typed into the time input is kept across a reload', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);

  await alarmTimeInput(page).fill('08:15');
  await waitForSave(
    page,
    (data) => data.alarms?.[0]?.time?.hours === 8 && data.alarms[0].time.minutes === 15,
  );

  await page.reload();
  await flipToBack(page);
  await expect(alarmTimeInput(page)).toHaveValue('08:15');
  await toggleAlarm(page);
  await flipToFront(page);
  await expect(page.getByTestId('clock-alarm-at')).toHaveText('Alarm at 08:15');
});

test('the time input works from the keyboard', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);

  // Tab from the back arrow reaches the time; the arrow keys change the hour.
  await page.getByRole('button', { name: 'Back to the clock' }).focus();
  await page.keyboard.press('Tab');
  await expect(alarmTimeInput(page)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(alarmTimeInput(page)).toHaveValue('08:00');
  await waitForSave(page, (data) => data.alarms?.[0]?.time?.hours === 8);
});

test('the keep-this-tab-open hint is one slim line and can be put away', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);
  await toggleAlarm(page);

  const hint = page.getByTestId('blocker-keepOpen');
  await expect(hint).toBeVisible();
  const box = await hint.boundingBox();
  expect(box?.height).toBeLessThanOrEqual(32);

  await page.getByTestId('blocker-keepOpen-dismiss').click();
  await expect(hint).toHaveCount(0);
});

test('the More options button is a full touch target on the art', async ({ page }) => {
  await openHome(page);
  const menu = await page.getByTestId('home-menu').boundingBox();
  const card = await page.getByTestId('home-card').boundingBox();
  expect(menu?.width).toBeGreaterThanOrEqual(44);
  expect(menu?.height).toBeGreaterThanOrEqual(44);
  // Inside the card, and on a wide window inside the letterboxed art (800 x 424 scaled).
  if (menu === null || card === null) {
    throw new Error('no layout');
  }
  const scale = Math.min(card.width / 800, card.height / 424);
  const wide = card.width >= card.height * 1.2;
  const artTop = wide ? card.y + (card.height - 424 * scale) / 2 : card.y;
  expect(menu.y).toBeGreaterThanOrEqual(artTop);
  expect(menu.x + menu.width).toBeLessThanOrEqual(card.x + card.width);
});

test('on the settings page the More options button sits in the top bar', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);
  const centreY = async (testID: string) => {
    const box = await page.getByTestId(testID).boundingBox();
    return box === null ? Number.NaN : box.y + box.height / 2;
  };
  // Level with the back arrow once the card has finished turning.
  await expect
    .poll(async () => Math.abs((await centreY('home-menu')) - (await centreY('alarm-setup-close'))))
    .toBeLessThanOrEqual(2);
  const menu = await page.getByTestId('home-menu').boundingBox();
  const card = await page.getByTestId('home-card').boundingBox();
  if (menu === null || card === null) {
    throw new Error('no layout');
  }
  // At the right end of the bar.
  expect(card.x + card.width - (menu.x + menu.width)).toBeLessThanOrEqual(8);
});

for (const legacy of LEGACY_DATA) {
  test(`data saved under ${legacy.key} is moved over and kept`, async ({ page }) => {
    const saved = {
      version: 1,
      alarm: { enabled: false, time: { hours: 6, minutes: 45 }, triggerAt: null },
      settings: { sound: legacy.sound },
    };
    await page.addInitScript(
      ({ key, value }) => {
        if (window.sessionStorage.getItem('seeded') === null) {
          window.sessionStorage.setItem('seeded', '1');
          window.localStorage.setItem(key, value);
        }
      },
      { key: legacy.key, value: JSON.stringify(saved) },
    );
    await openHome(page);
    await flipToBack(page);

    await expect(alarmTimeInput(page)).toHaveValue('06:45');
    const left = await page.evaluate((key) => window.localStorage.getItem(key), legacy.key);
    expect(left).toBeNull();

    await page.reload();
    await flipToBack(page);
    await expect(alarmTimeInput(page)).toHaveValue('06:45');

    // The one alarm of the old data is now the only alarm of the list.
    await alarmTimeInput(page).fill('06:50');
    await waitForSave(
      page,
      (data) => data.alarms?.length === 1 && data.alarms[0]?.time?.minutes === 50,
    );
  });
}
