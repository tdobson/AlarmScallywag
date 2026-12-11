/**
 * @fileoverview The one-line wording of the problems above the alarm list.
 */
import { APP_NAME } from '@/constants/brand';
import { alarmBlockers } from '../permissions';
import { isDismissible, shortBlockerText } from './blocker-text';

const NOTHING_ALLOWED = {
  backgroundAlarms: false,
  exactAlarms: false,
  fullScreenIntent: false,
  notifications: false,
};

describe('shortBlockerText', () => {
  it('fits every problem on one line of a small phone', () => {
    for (const kind of ['android', 'web', 'fallback'] as const) {
      for (const blocker of alarmBlockers(NOTHING_ALLOWED, kind, true)) {
        expect(shortBlockerText(blocker.id, kind).length).toBeLessThanOrEqual(41);
      }
    }
  });

  it('asks to keep the tab open on the web and the app open elsewhere', () => {
    expect(shortBlockerText('keepOpen', 'web')).toMatch(/Keep this tab open/);
    expect(shortBlockerText('keepOpen', 'fallback')).toBe(`Keep ${APP_NAME} open so it can ring`);
  });
});

describe('isDismissible', () => {
  it('lets the keep-open hint go, but not a permission that can be fixed', () => {
    const [keepOpen, notifications] = alarmBlockers(NOTHING_ALLOWED, 'web', true);
    expect(keepOpen.id).toBe('keepOpen');
    expect(isDismissible(keepOpen)).toBe(true);
    expect(isDismissible(notifications)).toBe(false);
  });
});
