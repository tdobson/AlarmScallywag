# AlarmScallywag: start here

AlarmScallywag is an alarm clock you cannot turn off while you are still asleep. It is based on
EvilAlarm, which started in 2010 as a Maemo app for the Nokia N900 (Qt, by Christian Pulvermacher,
with the "Wakedo" UI by Olli Savolainen, pilpi). This repo is an Expo (React Native + TypeScript)
port of it, renamed AlarmScallywag, that runs on **Android** and on the **web**. The original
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

| Path                                                               | What it is                                                                                                                                                                         |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `legacy/maemo/`                                                    | The original Qt/QML app, untouched. `src/modules/blubbels.cpp` is the game.                                                                                                        |
| `src/types/`                                                       | Shared types. `*.types.ts`. The contracts between core, services and UI.                                                                                                           |
| `src/constants/`                                                   | Game constants, default settings and ranges, theme.                                                                                                                                |
| `src/core/`                                                        | Pure TypeScript, no React or platform imports: the Blubbels and Plop engines, the alarm session state machine, time maths, history, settings. Unit tested.                         |
| `src/services/`                                                    | Platform adapters behind `src/types/platform.types.ts`: alarm scheduling and ringing (`.android.ts` uses the native module, `.web.ts` uses browser APIs), storage, motion, power.  |
| `src/state/`                                                       | App state provider: persisted data, alarm orchestration.                                                                                                                           |
| `src/hooks/`, `src/components/`, `src/screens/`, `src/navigation/` | UI. `components/wakedo` is the clock UI (front of the Home card), `components/alarm-setup` the Material alarm settings page on its back, `components/blubbels` the game board.     |
| `modules/alarm-scallywag-native/`                                  | Local Expo module (Kotlin): exact alarms (`AlarmManager.setAlarmClock`), the foreground ringing service, the full-screen alarm notification, re-arming after reboot. Android only. |
| `assets/`                                                          | The app icon PNGs (rendered from the SVG sources in `assets/icon/`), the Wakedo images (from `legacy/maemo/qml`), the alarm sound.                                                 |
| `e2e/`                                                             | Playwright smoke tests against the web export.                                                                                                                                     |
| `scripts/low`                                                      | Runs a command at the lowest CPU and IO priority.                                                                                                                                  |
| `scripts/android-compile.sh`                                       | Compiles the Android app, locally or on a build host (see Machine rules).                                                                                                          |
| `scripts/render-icons.mjs`                                         | Renders `assets/icon/*.svg` to the icon PNGs (`npm run gen:icons`).                                                                                                                |
| `CREDITS.md`                                                       | Who made EvilAlarm and its artwork, with licences. Keep it in step with the About screen (`src/screens/about/credits.ts`).                                                         |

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
   hook blocks `eas build|submit|update` unless the command carries `SCALLYWAG_EAS_OK=1`.
5. `origin` may point at the upstream repo (cpulvermacher/EvilAlarm). Never push there. Pushing
   needs the maintainer's go-ahead; a hook blocks `git push` unless the command carries
   `SCALLYWAG_PUSH_OK=1`.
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
  dynamic values. React Native Paper for standard UI (dark theme), custom art for the Wakedo
  screens and the game.
- Small functions, early returns, cognitive complexity under 15, files under about 400 lines.
- Test first for logic in `src/core` (Arrange, Act, Assert; behaviour over internals).
- `@/` is an alias for `src/`.

## Faithful port notes

These are deliberate, so do not "fix" them back:

- The name: this app is AlarmScallywag, based on EvilAlarm. Use the new name for the app itself
  (UI text, ids, storage keys, the native module) and EvilAlarm only for the original (credits,
  `legacy/maemo`, the upstream repo, C++ names like `setEvilAlarm`). Blubbels and Wakedo keep their
  names. Data saved under the old `evilalarm:` keys is moved to `alarmscallywag:` on first read,
  and a stored sound id `'evil'` reads as `'scallywag'`. Keep the credits to Christian Pulvermacher
  and Olli Savolainen (pilpi) on the About screen and in the file headers.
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
- Home card: the front is the Wakedo photo clock (TimeDisplay.qml) and its bell corner turns the
  card over, as in the original. The back is NOT the original AlarmSettings.qml (hour and minute
  wheels, metal-ball switch, text links, "Ok!" corner): the maintainer found that too much like a Qt
  selector and chose a standard Material 3 page instead (`components/alarm-setup`, React Native
  Paper): a top bar whose back arrow (and Android's back button) turns the card back, the alarm
  time in large type that opens the system time picker (Android's clock dialog through
  `DateTimePickerAndroid`, the browser's own `<input type="time">` on the web), a switch row with
  the time left, and list rows for Previous alarms and the alarm type. Times follow the phone's
  12 or 24 hour setting (expo-localization). Do not bring the wheels back.
- Known differences: the default alarm type is Blubbels (the original defaulted to Normal). The
  alarm is one-shot as before, but Normal also gives up after the timeout. Popped bubbles get a short pop effect (new). Bubbles that fall through two gaps in one
  move animate the full distance (the original snapped part of the way).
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
  keeps its game. Sessions saved before Plop read as Blubbels.
- Leaving the app while it rings (Home, the power button) counts as inactivity at once: a paused
  or quietened ring comes straight back at full volume, because Android stops the JS tick and the
  sensors in the background (the original's timer kept running).
- A ring already past its timeout gives up there instead, and on Android the timeout also runs
  natively (RingService's watchdog), so a ring in the background still goes silent on time; it
  stays until the app shows Stop. Test rings only give up with the app open (a test snooze
  restarts the session without a new native ring).
