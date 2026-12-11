/**
 * Shared steps for the web smoke tests. Every test starts in a fresh browser context, so
 * localStorage (the app's saved data) starts empty unless a test seeds it.
 */
import { expect, type Locator, type Page } from '@playwright/test';

/** The key src/services/storage.ts saves the app data under (AsyncStorage is localStorage here). */
export const DATA_KEY = 'wakeypop:data:v1';

/**
 * Where earlier builds of this port kept the same data, newest first (LEGACY_STORAGE_PREFIXES in
 * src/constants/brand.ts), each with the id the bundled sound had then.
 */
export const LEGACY_DATA = [
  { key: 'alarmscallywag:data:v1', sound: 'scallywag' },
  { key: 'evilalarm:data:v1', sound: 'evil' },
] as const;

/** Opens the app at / and waits for the home screen. */
export async function openHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('home-screen')).toBeVisible();
}

/** The on and off switch of an alarm card, by its name: "07:00 alarm", "07:30 alarm, Work". */
export function cardSwitch(page: Page, name: string): Locator {
  return page.getByRole('switch', { name, exact: true });
}

/** Taps an alarm card's switch, which toggles it. */
export async function toggleCard(page: Page, name: string): Promise<void> {
  const before = await cardSwitch(page, name).getAttribute('aria-checked');
  await cardSwitch(page, name).click();
  await expect(cardSwitch(page, name)).not.toHaveAttribute('aria-checked', before ?? '');
}

/** The big header above the list: "Alarm in 7 hours 12 minutes" or "All alarms are off". */
export function nextAlarmTitle(page: Page): Locator {
  return page.getByTestId('next-alarm-title');
}

/** Opens an alarm of the list in the editor by its id. */
export async function openAlarm(page: Page, id: string): Promise<void> {
  await page.getByTestId(`alarm-card-${id}-open`).click();
  await expect(page.getByTestId('alarm-editor')).toBeVisible();
}

/** Opens the editor on a new alarm with the + button. */
export async function openNewAlarm(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Add alarm' }).click();
  await expect(page.getByTestId('alarm-editor')).toBeVisible();
}

/** The big alarm time in the editor: on the web, the browser's own time input. */
export function alarmTimeInput(page: Page): Locator {
  return page.getByTestId('alarm-time');
}

/** Saves the alarm in the editor and waits for Home. */
export async function saveAlarm(page: Page): Promise<void> {
  await page.getByTestId('editor-save').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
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
    { key: DATA_KEY, value: JSON.stringify({ version: 2, ...data }) },
  );
}

/** The parts of a saved alarm the tests look at. */
export interface SavedAlarm {
  id?: string;
  enabled?: boolean;
  time?: { hours: number; minutes: number };
  repeatDays?: number[];
  module?: string;
  label?: string;
}

/** An alarm to seed: on, once, Bubble game, no label, unless `fields` say otherwise. */
export function seedAlarm(id: string, hours: number, minutes: number, fields: SavedAlarm = {}) {
  return {
    id,
    time: { hours, minutes },
    enabled: true,
    repeatDays: [],
    module: 'blubbels',
    label: '',
    triggerAt: null,
    ...fields,
  };
}

/** The parts of the saved AppData the tests look at. */
export interface SavedData {
  alarms?: SavedAlarm[];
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
