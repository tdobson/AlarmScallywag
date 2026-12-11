/**
 * @fileoverview The app's name, in one place for all the code. Files that cannot import it
 * (app.json, package.json, the Kotlin module, public/index.html, the docs) are listed under
 * "Renaming checklist" in AGENTS.md.
 */

/** The name people see: titles, the About screen, notifications. */
export const APP_NAME = 'Wakeypop';

/** For tight spaces such as the web app manifest (under 12 characters). */
export const APP_SHORT_NAME = 'Wakeypop';

/** The deep link scheme; the same as scheme in app.json. */
export const APP_SCHEME = 'wakeypop';

/** Where this app's source lives. */
export const REPO_URL = 'https://github.com/tdobson/Wakeypop';

/** Every key the app saves its data under starts with this. */
export const STORAGE_PREFIX = 'wakeypop:';

/**
 * Prefixes of the keys used by earlier builds of this port, newest first. Data found under one of
 * them is moved to STORAGE_PREFIX the first time it is read. A rename adds the old
 * STORAGE_PREFIX to the front of this list.
 */
export const LEGACY_STORAGE_PREFIXES: readonly string[] = ['alarmscallywag:', 'evilalarm:'];
