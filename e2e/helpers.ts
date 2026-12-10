/**
 * Shared steps for the web smoke tests. Every test starts in a fresh browser context, so
 * localStorage (the app's saved data) starts empty unless a test seeds it.
 */
import { expect, type Locator, type Page } from '@playwright/test';

/** The keys src/services/storage.ts uses (AsyncStorage is localStorage on the web). */
export const DATA_KEY = 'alarmscallywag:data:v1';

/** Where the app kept its data while it was still called EvilAlarm. */
export const LEGACY_DATA_KEY = 'evilalarm:data:v1';

/** Opens the app at / and waits for the home screen. */
export async function openHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('home-screen')).toBeVisible();
}

/** Turns the Wakedo card over to the alarm settings page with the bell corner. */
export async function flipToBack(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Alarm settings' }).click();
  await expect(page.getByRole('button', { name: 'Back to the clock' })).toBeVisible();
  await expect(page.getByTestId('home-card-back')).toHaveCSS('pointer-events', 'auto');
}

/** Turns the card back to the clock with the back arrow in the settings page's top bar. */
export async function flipToFront(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Back to the clock' }).click();
  await expect(page.getByTestId('home-card-front')).toHaveCSS('pointer-events', 'auto');
}

/** The alarm switch row on the settings page. */
export function alarmSwitch(page: Page): Locator {
  return page.getByRole('switch', { name: 'Alarm' });
}

/** The big alarm time: on the web, the browser's own time input. */
export function alarmTimeInput(page: Page): Locator {
  return page.getByTestId('alarm-time');
}

/** Taps the alarm switch row, which toggles it. */
export async function toggleAlarm(page: Page): Promise<void> {
  const before = await alarmSwitch(page).getAttribute('aria-checked');
  await alarmSwitch(page).click();
  await expect(alarmSwitch(page)).not.toHaveAttribute('aria-checked', before ?? '');
}

/** Opens the overflow menu on Home and picks an item by its test ID. */
export async function chooseMenu(
  page: Page,
  item: 'menu-play' | 'menu-play-plop' | 'menu-test' | 'menu-settings' | 'menu-about',
): Promise<void> {
  await page.getByTestId('home-menu').click();
  await page.getByTestId(item).click();
}

/**
 * Seeds the saved app data before the app loads, but only when nothing is stored yet, so a reload
 * keeps whatever the app saved since. The app fills in anything left out with defaults.
 */
export async function seedAppData(page: Page, data: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      if (window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, value);
      }
    },
    { key: DATA_KEY, value: JSON.stringify({ version: 1, ...data }) },
  );
}

/** The parts of the saved AppData the tests look at. */
export interface SavedData {
  alarm?: { enabled?: boolean; time?: { hours: number; minutes: number } };
  settings?: Record<string, unknown>;
  history?: { used?: Record<string, number>; favorites?: string[] };
}

/** Waits until the app has written data that passes `check` (saves are batched for 400 ms). */
export async function waitForSave(page: Page, check: (data: SavedData) => boolean): Promise<void> {
  await expect
    .poll(async () => {
      const raw = await page.evaluate((key) => window.localStorage.getItem(key), DATA_KEY);
      return raw !== null && check(JSON.parse(raw) as SavedData);
    })
    .toBe(true);
}
