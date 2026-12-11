# Wakeypop

An alarm clock that won't let you switch it off until you're actually awake.

When it goes off, you play a game. Every move you make quietens it, and if you stop for a few
seconds it comes straight back at full volume. It only gives up when you finish a game with a
decent score, and by then you're up.

![The clock, the alarm settings and a ringing alarm on a phone](docs/screenshots/phone.png)

Wakeypop runs on Android and in the browser. It's a new version of
[EvilAlarm](https://github.com/cpulvermacher/EvilAlarm), a 2010 app for the Nokia N900 by
Christian Pulvermacher, whose clock face Olli Savolainen (pilpi) designed. The game, the alarm
types and the clock come from there. More on that under [History](#history).

## The alarm types

- **Bubble game** (the default). Each time it rings you get one of two games, picked at random
  (you can switch either off). The alarm stops once a game ends with 500 points or more (you can
  change that). Half asleep, you will not make it in one go.
  - **Blubbels**, from the original. Tap a group of two or more touching bubbles of the same
    colour to select it, tap it again to pop it. A group of n bubbles scores n x n, so it pays to
    let groups grow.
  - **Plop**, new here. One bubble waits above the board. Press on a column to see where it would
    land, let go to drop it. Four or more of a colour touching pop, and n of them score n x n, so
    the trick is putting each bubble on its own colour and joining groups up.
- **Movement**. Keep the phone moving: put it in your pocket and go and put the kettle on. Stop
  moving and the volume climbs again. Optionally, plugging in the charger switches it off.
- **Normal**. A Stop button, for people who trust themselves.

You can have several alarms. Each one rings once, or on the days of the week you pick, and has
its own type, so the weekday alarm can be a game and the Sunday one a plain Stop button. The
original had a single alarm that rang once.

You can snooze, but only as often as you allow yourself in the settings (once, out of the box).
If nobody reacts at all, the alarm gives up after five minutes, as the original did.

Both games are also playable on their own from the menu, alarm or no alarm.

## Android and the web

On **Android** the alarm uses `AlarmManager.setAlarmClock`, so it fires on time even when the
phone is dozing. It rings through a foreground service on the alarm stream, opens over the lock
screen, survives the app being swiped away, and is set again after a reboot. The app asks for
notifications, exact alarms and (on Android 14 and later) full-screen alerts, and tells you on
the home screen if one of them is off.

The **web** version is the same app in a tab. A web page can't wake a sleeping computer or ring
from a closed tab, so the tab has to stay open. Fine for playing the game, and workable on a
laptop left awake by the bed.

There is no iOS version. Apple only opened up proper alarms to other apps with AlarmKit in
iOS 26, and even then the system's own Stop button can't be taken away, which rather defeats the
point.

## Status

Young. The Android app has been tested on one Samsung phone, the web version in Chromium, and
there's a decent set of automated tests (around 700 unit tests and a Playwright suite for the
web build). There are no release builds to download yet, so for now you build it yourself.

## Building it

You need Node 22 or newer. For Android you also need the Android SDK (platform 36) and JDK 17.

```sh
npm install
npm run web                  # run it in the browser
npm run android              # development build on a connected phone
npm run check                # lint, typecheck and unit tests
npm run e2e                  # web build plus the Playwright tests
scripts/android-compile.sh   # release APK into dist-android/
```

The alarm needs a small native module (`modules/wakeypop-native`, Kotlin), so Expo Go
won't do: use a development build or the APK. Without the module the app still runs, but alarms
only ring while it's open.

If you host the web build, make the server fall back to `index.html`, otherwise reloading a page
like `/settings` gives a 404.

[AGENTS.md](AGENTS.md) is the guide for working on the code: the layout of the repo, the
conventions, and the places where this version deliberately differs from EvilAlarm.

## History

EvilAlarm came out in 2010 for Maemo on the Nokia N900. Christian Pulvermacher wrote it, Blubbels
included, and kept it going until 2016. In 2011 Olli Savolainen redesigned it as "Wakedo": the
photo of an old alarm clock with hands that swing into place, and a page corner you flip to set
the alarm.

Wakeypop is a port of that app to React Native and TypeScript, done with Expo. The rules of
Blubbels are the same, down to how fast the bubbles fall, and the alarms behave as they did on
the N900. The clock face is still Wakedo's. The settings side of it is now a standard Android
page with the system time picker, and the bell on the page corner has been redrawn so that
everything in the app can be used commercially. The icon is new as well: an alarm clock built
out of the game's bubbles.

The original Qt source is kept in [`legacy/maemo/`](legacy/maemo/), and the full EvilAlarm
history is in this repository's git log.

## Credits

- Christian Pulvermacher: EvilAlarm, its alarm types and Blubbels.
- Olli Savolainen (pilpi): the Wakedo design.
- The clock photo is used with permission from Julia at Winter's Moon. The page corner is public
  domain (Benjamin Bois), and the clock animation builds on Nokia's Qt clocks example (BSD). The
  app icon and the bell were drawn for this app and are public domain (CC0).

[CREDITS.md](CREDITS.md) has the details and the licence of every piece, and the app's About
screen shows the same.

## Licence

GPL-2.0-or-later, like EvilAlarm. See [LICENSE](LICENSE).
