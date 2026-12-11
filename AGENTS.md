# Wakeypop: start here

Wakeypop is an alarm clock you cannot turn off while you are still asleep: you play a bubble game
to stop it. It is based on EvilAlarm, which started in 2010 as a Maemo app for the Nokia N900 (Qt,
by Christian Pulvermacher, with the "Wakedo" UI by Olli Savolainen, pilpi). This repo is an Expo
(React Native + TypeScript) port of it that runs on **Android** and on the **web**. The original
source is kept in `legacy/maemo/` and is the spec: when in doubt about how something should
behave, read the C++ or QML there. Who made what is in `CREDITS.md` and on the About screen.

The heart of it is **Blubbels**, a small bubble game. When the alarm rings you play it: every
move pauses the alarm, a few seconds of doing nothing brings it back at full volume, and it only
stops for good when a game ends with enough points (500 by default). A second game, **Plop**, is
new in this port: you drop bubbles one at a time and four of a colour touching pop. The game alarm
(shown as "Bubble game", id `blubbels`) picks Blubbels or Plop at random each time it rings. The
other alarm types are **Normal** (a Stop button) and **Movement** (the phone has to keep moving;
plugging in the charger can stop it).

## Map of the repo

| Path                                                               | What it is                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `legacy/maemo/`                                                    | The original Qt/QML app, untouched. `src/modules/blubbels.cpp` is the game.                                                                                                                                                                           |
| `src/types/`                                                       | Shared types. `*.types.ts`. The contracts between core, services and UI.                                                                                                                                                                              |
| `src/constants/`                                                   | Game constants, default settings and ranges, theme, and the app's name (`brand.ts`).                                                                                                                                                                  |
| `src/core/`                                                        | Pure TypeScript, no React or platform imports: the Blubbels and Plop engines, the alarm session state machine, time maths, history, settings, storage keys. Unit tested.                                                                              |
| `src/services/`                                                    | Platform adapters behind `src/types/platform.types.ts`: alarm scheduling and ringing (`.android.ts` uses the native module, `.web.ts` uses browser APIs), storage, motion, power.                                                                     |
| `src/state/`                                                       | App state provider: persisted data, alarm orchestration.                                                                                                                                                                                              |
| `src/hooks/`, `src/components/`, `src/screens/`, `src/navigation/` | UI. `components/alarm-list` the home list, `components/alarm-editor` and `components/alarm-time` the alarm editor, `components/ui` the Material list rows and dialogs of the settings screens, `components/blubbels` and `components/plop` the games. |
| `modules/wakeypop-native/`                                         | Local Expo module (Kotlin): exact alarms (`AlarmManager.setAlarmClock`), the foreground ringing service, the full-screen alarm notification, re-arming after reboot. Android only.                                                                    |
| `assets/`                                                          | The app icon PNGs (rendered from the SVG sources in `assets/icon/`) and the alarm sound.                                                                                                                                                              |
| `e2e/`                                                             | Playwright smoke tests against the web export.                                                                                                                                                                                                        |
| `scripts/low`                                                      | Runs a command at the lowest CPU and IO priority.                                                                                                                                                                                                     |
| `scripts/android-compile.sh`                                       | Compiles the Android app, locally or on a build host (see Machine rules).                                                                                                                                                                             |
| `scripts/render-icons.mjs`                                         | Renders `assets/icon/*.svg` to the icon PNGs (`npm run gen:icons`).                                                                                                                                                                                   |
| `CREDITS.md`                                                       | Who made EvilAlarm and its artwork, with licences. Keep it in step with the About screen (`src/screens/about/credits.ts`).                                                                                                                            |

## Commands

npm, Node 22+. Every script already runs through `scripts/low`.

```sh
npm install                 # install
npm test                    # jest (jest-expo), 2 workers
npm run typecheck           # tsc --noEmit
npm run lint                # biome check (npm run lint:fix to apply fixes)
npm run check               # lint + typecheck + test
npm run web                 # dev server, web
npm run export:web          # static web build into dist/
npm run export:android      # JS bundle for Android (proves Metro can bundle it, no SDK needed)
npm run e2e                 # export web, then Playwright smoke tests
npm run gen:icons           # render assets/icon/*.svg to the icon PNGs (Playwright's Chromium)
npx expo-doctor             # dependency and config sanity
scripts/android-compile.sh  # prebuild + Gradle assembleRelease (local), APK into dist-android/
```

Add dependencies with `npx expo install <pkg>` so versions match the SDK. Expo SDK 57.
Expo changes fast: check https://docs.expo.dev/versions/v57.0.0/ (and https://docs.expo.dev/llms.txt)
before trusting memory about an Expo API.

## Machine rules

Machine-specific notes (hosts, the test phone, accounts) live in `CLAUDE.local.md`, which is not
in git. The rules that apply everywhere:

1. Every build, test and export runs at the lowest priority, `nice -n 19 ionice -c 2 -n 7`, so the
   machine stays responsive: use `scripts/low <cmd>` (the npm scripts and
   `scripts/android-compile.sh` already do; child processes such as Gradle and Kotlin daemons
   inherit it). Commands run on another host over ssh too.
2. `scripts/android-compile.sh` builds locally when an Android SDK with platform 36 and a full
   JDK 17 are installed, otherwise on the host named in `ANDROID_BUILD_HOST`.
3. `adb` only for the one test device named in `.claude/hooks/test-device.local` (not in git), always
   with `-s <that device>`. No emulator. A hook enforces both.
4. EAS builds cost credits: only when the maintainer asks, with changes batched into one build. A
   hook blocks `eas build|submit|update` unless the command carries `MAINTAINER_EAS_OK=1`.
5. `origin` may point at the upstream repo (cpulvermacher/EvilAlarm). Never push there. Pushing
   needs the maintainer's go-ahead; a hook blocks `git push` unless the command carries
   `MAINTAINER_PUSH_OK=1`.
6. No em or en dashes anywhere a person reads: UI text, docs, comments, commit messages. A hook
   checks every edited file.
7. Licence is GPL-2.0-or-later. Dependencies must be compatible (MIT, BSD, ISC, Apache-2.0, MPL,
   LGPL, GPL are fine). Artwork must allow commercial use (CC0, CC BY, public domain, or our own).

## Conventions

The project's React Native and TypeScript conventions:

- TypeScript strict, no `any`, no non-null assertions. Biome is the linter and formatter
  (2 spaces, single quotes, semicolons, trailing commas, 100 columns).
- Components in PascalCase files, everything else kebab-case; screens end in `Screen`;
  types in `*.types.ts`; tests next to the code as `*.test.ts(x)`.
- Functional components with a props interface, `StyleSheet.create`, no inline styles except
  dynamic values. React Native Paper for standard UI (dark theme, in Wakedo's colours), custom
  art for the games.
- Small functions, early returns, cognitive complexity under 15, files under about 400 lines.
- Test first for logic in `src/core` (Arrange, Act, Assert; behaviour over internals).
- `@/` is an alias for `src/`.

## Renaming checklist

Code takes the app's name from `src/constants/brand.ts`, but some files cannot import it. A rename
touches all of these:

1. `src/constants/brand.ts`: `APP_NAME`, `APP_SHORT_NAME`, `APP_SCHEME`, `REPO_URL` and
   `STORAGE_PREFIX`. Put the old `STORAGE_PREFIX` at the front of `LEGACY_STORAGE_PREFIXES` so
   saved data moves over, and add it to the migration tests (`src/core/storage-keys.test.ts`,
   `src/services/storage.test.ts`, `src/services/alarm-platform-web-store.test.ts`). The About
   screen test (`src/screens/AboutScreen.test.tsx`) checks the name itself.
2. `app.json`: `name`, `slug`, `scheme` (the same as `APP_SCHEME`), `ios.bundleIdentifier`,
   `android.package`, and `web.name`, `web.shortName` and `web.description`. A new slug needs a new
   EAS project (`extra.eas.projectId`, which the maintainer sets up). Once the app is in a store,
   keep `android.package`: a store listing cannot change it. A new `android.package` is a
   separate app on the phone, with empty storage, so the storage migration of step 1 only helps
   the web (and renames that keep the package). The old app stays installed under its old name
   and its armed alarms keep ringing: switch its alarms off and uninstall it from the test phone.
3. `package.json`: `name` and `description`, and the two `name` fields at the top of
   `package-lock.json`. The APK name from `scripts/android-compile.sh` follows `name`.
4. The native module, with `git mv`: the folder `modules/<name>-native/` (imported by
   `src/services/alarm-platform.android.ts` and its test), the Kotlin package (the folder under
   `android/src/main/java/`, every `package` line, `group` and `namespace` in
   `android/build.gradle`, `NAME_PREFIX` and `TAG` in `AlarmContract.kt`), the classes
   `<Name>NativeModule` and `<Name>Package`, the module name in `Name(...)`, in
   `expo-module.config.json` and in `src/<Name>NativeModule.ts`, and the type names in
   `src/<Name>Native.types.ts` and `index.ts`, and the folder named at the top of
   `src/types/platform.types.ts`. The notification texts use the app's label, and
   `scripts/gen-alarm-sound.mjs` finds the module folder itself, so they need nothing.
5. `public/index.html`: the noscript text.
6. The icon, if it changes too: the SVG sources in `assets/icon/`, then `npm run gen:icons`.
7. The docs: `README.md`, this file and `CREDITS.md` (and the About screen's
   `src/screens/about/credits.ts`, which says the same).
8. The e2e tests: `DATA_KEY` and `LEGACY_DATA` in `e2e/helpers.ts`, and the titles and name in
   `e2e/screens.spec.ts` and `e2e/home.spec.ts`.
9. The GitHub repo and the `github` remote (`git remote set-url github <new url>`). Until the
   repo has the new name, `REPO_URL` and the About screen's source links give a 404.

Then grep for the old name, case-insensitive and also run together or with hyphens, outside
`node_modules`, `dist`, `legacy` and `prototypes`. Only the legacy prefix list, the old sound ids
and their tests should still have it.

Still open from the rename to Wakeypop, for the maintainer: step 9 (rename the GitHub repo and
set the `github` remote), a new EAS project for the new slug before the next EAS build (step 2),
and on the test phone, switching off the old app's alarms and uninstalling it (step 2). Delete
this paragraph once they are done.

## Faithful port notes

These are deliberate, so do not "fix" them back:

- The name: this app is Wakeypop, based on EvilAlarm. Use Wakeypop for the app itself (UI text,
  ids, storage keys, the native module), from `src/constants/brand.ts` wherever code can import
  it, and EvilAlarm only for the original (credits, `legacy/maemo`, the upstream repo, C++ names
  like `setEvilAlarm`). Blubbels and Wakedo keep their names (the theme's `WAKEDO_COLORS` are
  the original's Wakedo palette). Internal names that do not need the brand (the sound files, the
  notification icon, channel ids, test helpers) stay brand-neutral.
  Data saved by earlier builds of this port under the prefixes in `LEGACY_STORAGE_PREFIXES` is
  moved to `wakeypop:` on first read, and older ids of the bundled sound read as `'classic'`. Keep
  the credits to Christian Pulvermacher and Olli Savolainen (pilpi) on the About screen and in the
  file headers.
- Blubbels keeps the original rules: 11 x 11 grid, 5 colours, a cluster of n scores n*n, gravity
  pulls down, an empty column is closed by sliding the columns on its LEFT to the right and a new
  random column of random height drops in at the far left, the game ends when no pair is left,
  and then a new game starts. Animations use the original curve: 0.07 cells per 50 ms tick,
  times 1.7 every tick.
- Touch: the first tap selects a cluster (dotted outline in its colour plus the points it is
  worth), a second tap on it pops it. With a mouse, hovering selects and a click pops, as on the
  desktop build of the original.
- Alarm sessions follow `legacy/maemo/src/modules/alarm*.cpp` and `backend.cpp`: Blubbels moves
  pause the sound, inactivity for `inactivityTimeoutSec` turns it back up, after
  `alarmTimeoutMin` the alarm gives up and shows Stop. Snooze count and length as configured.
- Home is a standard alarm list, by the maintainer's choice, in the style of the Samsung and Google
  clock apps. It is NOT the original's Wakedo clock (TimeDisplay.qml, the photo clock whose page
  corner turned it over to AlarmSettings.qml with its hour and minute wheels and metal-ball
  switch): the Wakedo clock and its artwork are gone, and only its colours remain. Do not bring the
  clock or the wheels back. The list (`HomeScreen`, `components/alarm-list`) has a top bar with
  the app's name and the menu, a header with the time left until the soonest alarm ("Alarm in
  ..."), one card per alarm in order of time of day (day letters, or Today, Tomorrow or a date for
  a one-shot alarm; type, label and switch; tap to edit, long press (or a right click on the web)
  to delete after asking), and the add button (a round "+") for a new alarm.
- The alarm editor (`AlarmEditorScreen`, `components/alarm-editor`) follows Samsung's: the time in
  large type that opens the system time picker (Android's clock dialog through
  `DateTimePickerAndroid`, the browser's own `<input type="time">` on the web), seven day
  toggles in the locale's order (expo-localization's `firstWeekday`; on the web, where
  expo-localization cannot tell, `components/alarm-time/browser-locale.ts` asks Intl), a label,
  and rows for Alarm type and Previous times; Cancel and Save at the foot, delete in the top bar.
  Save switches the alarm on; Cancel, the back arrow and Android's back button leave without
  saving, without asking. The editor keeps its unsaved draft in `AlarmDraftProvider`, which the
  Alarm type and Previous times screens edit while it is open; opened without an editor (Settings,
  a deep link), Alarm type sets `settings.defaultModule` and a pick in Previous times adds a new
  alarm. Times follow the phone's 12 or 24 hour setting (the browser's locale on the web, through
  the same file).
- Settings, Alarm type, Previous times and About are standard Material 3 screens built from React
  Native Paper, by the maintainer's choice, to match the list and the editor. They are NOT the
  original's Qt tabs with spin boxes. Every screen of the stack has the same Paper top bar as
  Home (`navigation/StackHeader.tsx`), not React Navigation's own header. Each is a list of
  sections (`List.Section` with a subheader) of rows from `components/ui`: a number is a row
  showing its value ("10 minutes") that opens `NumberDialog` (the setting's help, a number field
  between minus and plus, the range under it, OK only for a whole number in the range); on or
  off is a `Switch` on its row (`SwitchListItem`); a choice of a few is radio rows
  (`RadioListItem`), inline for the alarm types and in a dialog for the sound. On the web, Escape
  closes the dialogs (`useEscapeOnWeb`) and a number dialog opens with the focus in its field.
  The numbers, their units and help are in `src/screens/number-settings.ts`. Alarm type says its
  settings apply to every alarm. Previous times lists Favourites and Frequently used as rows with
  a star (favourite or not) and a menu with Remove (also a long press, and a right click on the
  web); a pick without an editor open switches on the one-shot alarm already set for that time
  (`oneShotAtTime`) or adds one, so it rings the next time the clock shows it (a repeating alarm
  at that time does not count). Turning off the last game shows a snackbar instead. Rows are at
  least 48 dp high and are the switch or radio for screen readers. Do not bring the steppers or
  the time buttons back.
- Known differences: the default alarm type is Blubbels (the original defaulted to Normal).
  Normal also gives up after the timeout. Popped bubbles get a short pop effect (new). Bubbles
  that fall through two gaps in one move animate the full distance (the original snapped part of
  the way).
- Several alarms (new). The original had one: a single `wake_at` time in QSettings and a
  background daemon that slept until it, rang once and was gone. Here `AppData.alarms` is a list
  (data version 2; the single `alarm` and `settings.module` of version 1 are migrated in
  `src/core/alarm/settings.ts`). Each alarm has an id, a time, on or off, repeat days
  (`repeatDays`, 0 is Sunday, empty means once), its own type (`module`) and an optional label.
  A one-shot alarm switches off when its ring is over (and, as a safety net, when it turns up more
  than 15 minutes in the past and is not the one ringing); a repeating alarm stays on. The
  settings of each type (target score, thresholds, timeout, snoozes) stay shared by all alarms;
  `settings.defaultModule` is the type for new alarms and for Test alarm. The history counts
  follow mainwindow.cpp per alarm (switching one on counts its time, off uncounts it).
- Scheduling: `buildSchedule` (`src/core/alarm/schedule.ts`) lists every ring of the next 8 days
  and the platform gets the whole list (`scheduleAlarms`), again on every change, launch and
  return to the foreground. Android stores it and arms only the earliest entry with
  `setAlarmClock`, then the next when one fires, and again after a reboot; the web polls the list.
  The snooze has a slot of its own (`scheduleSnooze`). Each ring says which alarm rang
  (`alarmId`), and the session keeps it with that alarm's type, so a restored session keeps both.
  A ring of another alarm during a session, or a later ring of the same one (a repeating alarm a
  day on), ends that session (its one-shot switches off and its snooze goes) and starts a new
  one, also when that ring came while the app was not running. Alarms due at the same minute ring
  once, as the first of the list, and every one-shot among them switches off when that ring is
  over. The ring screen and the Android notification show the label of the alarm that rings
  (`ScheduledRing.label`).
- Blubbels screen: the score is a bar above the board ("Score: N" with Best or Need), not the
  on-board badge (BlubbelsBoard still draws that with `showScore`). A touch on the points badge
  confirms the selection even where the badge covers another bubble; mouse clicks stay strict.
  The game-over message waits until the last move has landed (onGameOver still fires at once).
  Growing bubbles are small glossy copies; the original kept the gradient on the full cell.
- Plop (new, `src/core/plop`, `components/plop`) shares the Blubbels board, bubbles, falling
  curve and pop effect. The bottom 5 rows start filled with no group of four, a game is a bag of
  85 bubbles (or until the board is full), a group of n scores n*n, and a group that forms as
  bubbles fall scores double, then triple. The bag size is tuned so the one target setting (500)
  suits both games (see `src/constants/plop.ts`); keep them balanced if either changes. Input is
  press to aim, slide, let go to drop; letting go off the board cancels and does not count as a
  move. Faint rings mark column tops of the waiting colour.
- The game alarm stores its game in the session (`game`), picked by `pickGame` from the enabled
  games (`settings.games`, never empty) and seeded by the ring's start time, so a restored session
  keeps its game. Sessions saved before Plop read as Blubbels, and sessions saved before there
  were several alarms have no `alarmId` (null).
- Leaving the app while it rings (Home, the power button) counts as inactivity at once: a paused
  or quietened ring comes straight back at full volume, because Android stops the JS tick and the
  sensors in the background (the original's timer kept running).
- A ring already past its timeout gives up there instead, and on Android the timeout also runs
  natively (RingService's watchdog), so a ring in the background still goes silent on time; it
  stays until the app shows Stop. Test rings only give up with the app open (a test snooze
  restarts the session without a new native ring).
