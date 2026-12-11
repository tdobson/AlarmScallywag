import { expect, test } from '@playwright/test';
import {
  alarmTimeInput,
  cardSwitch,
  LEGACY_DATA,
  nextAlarmTitle,
  openAlarm,
  openHome,
  openNewAlarm,
  saveAlarm,
  seedAlarm,
  seedAppData,
  toggleCard,
  waitForSave,
} from './helpers';

test('a fresh install lists one 07:00 alarm, switched off', async ({ page }) => {
  await openHome(page);

  await expect(page.getByText('Wakeypop', { exact: true })).toBeVisible();
  await expect(nextAlarmTitle(page)).toHaveText('All alarms are off');
  const card = page.getByTestId('alarm-card-alarm-1');
  await expect(card).toContainText('07:00');
  await expect(card).toContainText('Bubble game');
  await expect(cardSwitch(page, '07:00 alarm')).toHaveAttribute('aria-checked', 'false');
});

test('switching an alarm on counts down to it, and it survives a reload', async ({ page }) => {
  await openHome(page);

  await toggleCard(page, '07:00 alarm');
  await expect(nextAlarmTitle(page)).toContainText('Alarm in');
  await expect(page.getByTestId('next-alarm-when')).toHaveText(/^(Today|Tomorrow), 07:00$/);
  await waitForSave(page, (data) => data.alarms?.[0]?.enabled === true);

  await page.reload();
  await expect(cardSwitch(page, '07:00 alarm')).toHaveAttribute('aria-checked', 'true');
  await expect(nextAlarmTitle(page)).toContainText('Alarm in');
});

test('the + button adds an alarm with its own time, days and label', async ({ page }) => {
  await openHome(page);
  await openNewAlarm(page);
  await expect(page).toHaveTitle(/Add alarm/);
  await expect(page.getByTestId('repeat-summary')).toHaveText('Once');
  await expect(page.getByLabel('Delete alarm')).toHaveCount(0);

  await alarmTimeInput(page).fill('06:15');
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
    await page.getByRole('checkbox', { name: day }).click();
  }
  await expect(page.getByRole('checkbox', { name: 'Monday' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByTestId('repeat-summary')).toHaveText('Weekdays');
  await page.getByTestId('editor-label').fill('Work');
  await saveAlarm(page);

  // Sorted by time of day: the new 06:15 comes before the 07:00 alarm, and is on.
  const times = page.getByTestId(/^alarm-card-[\w-]+-time$/);
  await expect(times).toHaveText(['06:15', '07:00']);
  await expect(cardSwitch(page, '06:15 alarm, Work')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('06:15, Work, Weekdays, Bubble game')).toBeVisible();
  await waitForSave(page, (data) =>
    (data.alarms ?? []).some(
      (alarm) =>
        alarm.label === 'Work' &&
        alarm.enabled === true &&
        alarm.repeatDays?.join() === '1,2,3,4,5' &&
        alarm.time?.hours === 6,
    ),
  );
});

test('Cancel leaves an alarm as it was, Save keeps the change', async ({ page }) => {
  await openHome(page);

  await openAlarm(page, 'alarm-1');
  await expect(page).toHaveTitle(/Edit alarm/);
  await expect(alarmTimeInput(page)).toHaveValue('07:00');
  await alarmTimeInput(page).fill('06:30');
  await page.getByTestId('editor-cancel').click();
  await expect(page.getByTestId('alarm-card-alarm-1-time')).toHaveText('07:00');
  await expect(cardSwitch(page, '07:00 alarm')).toHaveAttribute('aria-checked', 'false');

  await openAlarm(page, 'alarm-1');
  await expect(alarmTimeInput(page)).toHaveValue('07:00');
  await alarmTimeInput(page).fill('06:30');
  await saveAlarm(page);
  await expect(page.getByTestId('alarm-card-alarm-1-time')).toHaveText('06:30');
  // Saving switches the alarm on, as in the phone's own clock app.
  await expect(cardSwitch(page, '06:30 alarm')).toHaveAttribute('aria-checked', 'true');
  await waitForSave(
    page,
    (data) => data.alarms?.[0]?.time?.minutes === 30 && data.alarms[0].enabled === true,
  );
});

test('the time input works from the keyboard', async ({ page }) => {
  await openHome(page);
  await openAlarm(page, 'alarm-1');

  // Tab from the last button of the top bar reaches the time; the arrow keys change the hour.
  await page.getByLabel('Delete alarm').focus();
  await page.keyboard.press('Tab');
  await expect(alarmTimeInput(page)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(alarmTimeInput(page)).toHaveValue('08:00');
  await saveAlarm(page);
  await waitForSave(page, (data) => data.alarms?.[0]?.time?.hours === 8);
});

test('an alarm is deleted from the editor, or with a long press, after asking', async ({
  page,
}) => {
  await seedAppData(page, {
    alarms: [seedAlarm('a', 6, 0), seedAlarm('b', 8, 0, { label: 'Late' })],
  });
  await openHome(page);

  await openAlarm(page, 'a');
  await page.getByLabel('Delete alarm').click();
  await expect(page.getByText('The 06:00 alarm goes for good.')).toBeVisible();
  await page.getByTestId('delete-alarm-confirm').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await expect(page.getByTestId('alarm-card-a')).toHaveCount(0);

  await page.getByTestId('alarm-card-b-open').click({ delay: 800 });
  await expect(page.getByText('The 08:00 alarm (Late) goes for good.')).toBeVisible();
  await page.getByTestId('delete-alarm-cancel').click();
  await expect(page.getByTestId('alarm-card-b')).toBeVisible();
  await page.getByTestId('alarm-card-b-open').click({ delay: 800 });
  await page.getByTestId('delete-alarm-confirm').click();

  await expect(page.getByTestId('alarm-card-b')).toHaveCount(0);
  await expect(nextAlarmTitle(page)).toHaveText('No alarms');
  await expect(page.getByText('Add one with the + button.')).toBeVisible();
  await waitForSave(page, (data) => data.alarms?.length === 0);
});

test('a right click on an alarm card offers to delete it, and Escape keeps it', async ({
  page,
}) => {
  await seedAppData(page, { alarms: [seedAlarm('a', 6, 0)] });
  await openHome(page);

  await page.getByTestId('alarm-card-a-open').click({ button: 'right' });
  await expect(page.getByText('The 06:00 alarm goes for good.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('delete-alarm-dialog')).toHaveCount(0);
  await expect(page.getByTestId('alarm-card-a')).toBeVisible();
});

test("the card's ripple and hover cover the whole card, switch column too", async ({ page }) => {
  await seedAppData(page, { alarms: [seedAlarm('a', 6, 0)] });
  await openHome(page);
  const card = await page.getByTestId('alarm-card-a').boundingBox();
  const main = await page.getByTestId('alarm-card-a-open').boundingBox();
  if (card === null || main === null) {
    throw new Error('no layout');
  }
  expect(main.width).toBe(card.width);
  expect(main.height).toBe(card.height);
});

test('the keep-this-tab-open hint is one slim line and can be put away', async ({ page }) => {
  await openHome(page);
  await toggleCard(page, '07:00 alarm');

  const hint = page.getByTestId('blocker-keepOpen');
  await expect(hint).toBeVisible();
  const box = await hint.boundingBox();
  expect(box?.height).toBeLessThanOrEqual(32);

  await page.getByTestId('blocker-keepOpen-dismiss').click();
  await expect(hint).toHaveCount(0);
});

test('the More options button is a full touch target at the end of the top bar', async ({
  page,
}) => {
  await openHome(page);
  const menu = await page.getByTestId('home-menu').boundingBox();
  const viewport = page.viewportSize();
  if (menu === null || viewport === null) {
    throw new Error('no layout');
  }
  expect(menu.width).toBeGreaterThanOrEqual(44);
  expect(menu.height).toBeGreaterThanOrEqual(44);
  expect(menu.y).toBeLessThan(64);
  expect(viewport.width - (menu.x + menu.width)).toBeLessThanOrEqual(8);
});

test('on a wide window the + button sits beside the cards, not on them', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, 'phones scroll the list clear of it');
  await seedAppData(page, {
    alarms: [5, 6, 7, 8, 9, 10].map((hours) => seedAlarm(`h${hours}`, hours, 0)),
  });
  await openHome(page);
  const fab = await page.getByRole('button', { name: 'Add alarm' }).boundingBox();
  const card = await page.getByTestId('alarm-card-h5').boundingBox();
  if (fab === null || card === null) {
    throw new Error('no layout');
  }
  expect(fab.x).toBeGreaterThanOrEqual(card.x + card.width);
});

test('the seven days fit on one line of a 320 px wide phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openHome(page);
  await openAlarm(page, 'alarm-1');
  const monday = await page.getByRole('checkbox', { name: 'Monday' }).boundingBox();
  const sunday = await page.getByRole('checkbox', { name: 'Sunday' }).boundingBox();
  if (monday === null || sunday === null) {
    throw new Error('no layout');
  }
  expect(sunday.y).toBe(monday.y);
  expect(sunday.x + sunday.width).toBeLessThanOrEqual(320);
});

test.describe('in a US English browser', () => {
  test.use({ locale: 'en-US' });

  test('times have AM or PM and the week starts on Sunday', async ({ page }) => {
    await seedAppData(page, { alarms: [seedAlarm('eve', 21, 5)] });
    await openHome(page);
    await expect(page.getByTestId('alarm-card-eve-time')).toHaveText('9:05');
    await expect(page.getByTestId('alarm-card-eve')).toContainText('PM');

    await openAlarm(page, 'eve');
    const days = page.getByTestId(/^repeat-day-\d$/);
    await expect(days.first()).toHaveAttribute('data-testid', 'repeat-day-0');
    await expect(days.last()).toHaveAttribute('data-testid', 'repeat-day-6');
  });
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

    await expect(page.getByTestId('alarm-card-alarm-1-time')).toHaveText('06:45');
    const left = await page.evaluate((key) => window.localStorage.getItem(key), legacy.key);
    expect(left).toBeNull();

    await page.reload();
    await expect(page.getByTestId('alarm-card-alarm-1-time')).toHaveText('06:45');

    // The one alarm of the old data is now the only alarm of the list.
    await openAlarm(page, 'alarm-1');
    await alarmTimeInput(page).fill('06:50');
    await saveAlarm(page);
    await waitForSave(
      page,
      (data) => data.alarms?.length === 1 && data.alarms[0]?.time?.minutes === 50,
    );
  });
}
