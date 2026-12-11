/**
 * @fileoverview What the platform capabilities mean for the user: the problems Home warns about
 * (alarmBlockers) and the permission rows in Settings (permissionRows). Pure, so it is tested
 * without rendering.
 */
import { APP_NAME } from '@/constants/brand';
import type {
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
} from '@/types/platform.types';

/** How to fix something: ask for permissions, or open a settings page. */
export type PermissionFix = { type: 'request' } | { type: 'open'; page: PlatformSettingsPage };

export interface AlarmBlocker {
  id: 'notifications' | 'exactAlarms' | 'fullScreenIntent' | 'keepOpen';
  message: string;
  /** The button that fixes it, or null for a plain hint. */
  fix: PermissionFix | null;
  fixLabel: string | null;
}

type PlatformKind = AlarmPlatform['kind'];

const REQUEST: PermissionFix = { type: 'request' };

function notificationsBlocker(kind: PlatformKind): AlarmBlocker {
  return {
    id: 'notifications',
    message:
      kind === 'web'
        ? 'Notifications are off, so the alarm cannot get your attention from another tab.'
        : 'Notifications are off, so the alarm cannot show itself when it rings.',
    fix: REQUEST,
    fixLabel: 'Allow',
  };
}

const EXACT_ALARMS: AlarmBlocker = {
  id: 'exactAlarms',
  message: 'Alarms and reminders are not allowed, so the alarm may ring late or not at all.',
  fix: { type: 'open', page: 'exactAlarm' },
  fixLabel: 'Allow',
};

const FULL_SCREEN: AlarmBlocker = {
  id: 'fullScreenIntent',
  message: 'Full-screen alarms are off, so the alarm cannot appear over the lock screen.',
  fix: { type: 'open', page: 'fullScreenIntent' },
  fixLabel: 'Allow',
};

function keepOpenHint(kind: PlatformKind): AlarmBlocker {
  return {
    id: 'keepOpen',
    message:
      kind === 'web'
        ? `Keep this tab open: the alarm only rings while ${APP_NAME} is open in the browser.`
        : `Keep ${APP_NAME} open: the alarm only rings while the app is running.`,
    fix: null,
    fixLabel: null,
  };
}

/**
 * The things that stop the alarm from ringing properly, most serious first. The web cannot ring
 * with the tab closed and does not need notifications to ring, so those only show while the alarm
 * is on.
 */
export function alarmBlockers(
  capabilities: PlatformCapabilities | null,
  kind: PlatformKind,
  alarmOn: boolean,
): AlarmBlocker[] {
  if (capabilities === null) {
    return [];
  }
  const blockers: AlarmBlocker[] = [];
  if (!capabilities.backgroundAlarms && alarmOn) {
    blockers.push(keepOpenHint(kind));
  }
  if (!capabilities.notifications && (kind !== 'web' || alarmOn)) {
    blockers.push(notificationsBlocker(kind));
  }
  if (!capabilities.exactAlarms) {
    blockers.push(EXACT_ALARMS);
  }
  if (!capabilities.fullScreenIntent) {
    blockers.push(FULL_SCREEN);
  }
  return blockers;
}

export interface PermissionRow {
  id: 'notifications' | 'exactAlarms' | 'fullScreenIntent' | 'backgroundAlarms' | 'app';
  title: string;
  description: string;
  /** null when there is no yes/no state (the app settings link). */
  granted: boolean | null;
  fix: PermissionFix | null;
}

function androidRows(capabilities: PlatformCapabilities): PermissionRow[] {
  return [
    {
      id: 'notifications',
      title: 'Notifications',
      description: 'Shows the ringing alarm and lets you get back to it.',
      granted: capabilities.notifications,
      fix: { type: 'open', page: 'notifications' },
    },
    {
      id: 'exactAlarms',
      title: 'Alarms and reminders',
      description: 'Lets the alarm ring at exactly the time you set.',
      granted: capabilities.exactAlarms,
      fix: { type: 'open', page: 'exactAlarm' },
    },
    {
      id: 'fullScreenIntent',
      title: 'Full-screen alarm',
      description: 'Shows the alarm over the lock screen.',
      granted: capabilities.fullScreenIntent,
      fix: { type: 'open', page: 'fullScreenIntent' },
    },
    {
      id: 'app',
      title: 'App settings',
      description: `Battery use and everything else Android lets you change for ${APP_NAME}.`,
      granted: null,
      fix: { type: 'open', page: 'app' },
    },
  ];
}

function webRows(capabilities: PlatformCapabilities): PermissionRow[] {
  return [
    {
      id: 'notifications',
      title: 'Notifications',
      description: capabilities.notifications
        ? 'The alarm can get your attention from another tab.'
        : 'Lets the alarm get your attention from another tab. If the browser blocked them, allow them in its site settings.',
      granted: capabilities.notifications,
      fix: capabilities.notifications ? null : REQUEST,
    },
    {
      id: 'backgroundAlarms',
      title: 'Alarms with the tab closed',
      description: 'Browsers cannot do this: keep the tab open while the alarm is on.',
      granted: capabilities.backgroundAlarms,
      fix: null,
    },
  ];
}

/** The rows of the Permissions section in Settings. Empty when the platform needs none. */
export function permissionRows(
  capabilities: PlatformCapabilities | null,
  kind: PlatformKind,
): PermissionRow[] {
  if (capabilities === null || kind === 'fallback') {
    return [];
  }
  return kind === 'android' ? androidRows(capabilities) : webRows(capabilities);
}
