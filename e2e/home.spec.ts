import { expect, test } from '@playwright/test';
import { alarmSwitch, flipToBack, openHome, toggleAlarm, waitForSave } from './helpers';

test('home shows the clock and turns over to the alarm settings', async ({ page }) => {
  await openHome(page);

  await expect(page.getByTestId('clock-time')).toHaveText(/^\d\d:\d\d$/);
  await expect(page.getByTestId('clock-no-alarm')).toHaveText('No alarm');

  await flipToBack(page);
  await expect(page.getByTestId('spinner-hours')).toHaveAttribute('aria-valuenow', '7');
  await expect(page.getByTestId('spinner-minutes')).toHaveAttribute('aria-valuenow', '0');
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('link-history')).toBeVisible();

  await page.getByRole('button', { name: 'Ok' }).click();
  await expect(page.getByTestId('home-card-front')).toHaveCSS('pointer-events', 'auto');
});

test('switching the alarm on shows the time left, and it survives a reload', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);

  await toggleAlarm(page);
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('until-alarm')).toContainText('Until alarm:');
  await waitForSave(page, (data) => data.alarm?.enabled === true);

  await page.reload();
  await expect(page.getByTestId('clock-alarm-at')).toHaveText('Alarm at 07:00');
  await flipToBack(page);
  await expect(alarmSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('until-alarm')).toContainText('Until alarm:');
});

test('the arrow keys move the hour wheel and the new time is kept', async ({ page }) => {
  await openHome(page);
  await flipToBack(page);

  await page.getByTestId('spinner-hours').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('spinner-hours')).toHaveAttribute('aria-valuenow', '8');
  await waitForSave(page, (data) => data.alarm?.time?.hours === 8);

  await page.reload();
  await flipToBack(page);
  await expect(page.getByTestId('spinner-hours')).toHaveAttribute('aria-valuenow', '8');
});
