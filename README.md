# AlarmScallywag

An alarm clock you can't turn off while you're still asleep.

AlarmScallywag is based on EvilAlarm, a Maemo app for the Nokia N900 that Christian Pulvermacher
wrote in 2010, with the "Wakedo" clock design by Olli Savolainen (pilpi). It's a port of that app
to Android and the web, built with Expo and TypeScript, under a new name. The original Qt source
lives in [`legacy/maemo/`](legacy/maemo/) and is still the reference for how things should behave.

![Home screen, alarm settings and the Blubbels alarm on a phone](docs/screenshots/phone.png)

## How it gets you up

You pick one of three alarm types:

- **Blubbels** (the default). The alarm makes you play a small bubble game. Tap a group of two or
  more touching bubbles of the same colour to select it, tap again to pop it. A group of n bubbles
  is worth n x n points. Each move quiets the alarm, but stop playing for a few seconds and it
  comes back at full volume. It only switches off when a game ends with enough points (500 unless
  you change it). If you're too sleepy to play well, you'll be playing for a while.
- **Normal**. A Stop button. For people who trust themselves.
- **Movement**. The phone has to keep moving. Put it in your pocket and go and make breakfast.
  Optionally, plugging in the charger turns it off.

Snooze is there too, limited to however many times you allow yourself (once by default). If you
really can't wake up, the alarm gives up after five minutes and shows a Stop button, as the
original did.

You can also play Blubbels any time from the menu, without an alarm attached. It's a good little
game.

## Android and the web

On **Android** the alarm is scheduled with `AlarmManager.setAlarmClock`, so it goes off on time
even in Doze, rings through a foreground service on the alarm audio stream, and opens over the lock
screen. It is re-armed after a reboot. You'll be asked for notification and exact-alarm permission,
and on Android 14+ for full-screen alerts; the home screen tells you if any of them is missing.

The **web** version is the same app in a browser tab. A web page can't wake a sleeping computer
or ring from a closed tab, so the tab has to stay open (the app reminds you). It's good for
trying the game, and fine on a laptop left awake by the bed.

## Running it

You need Node 22 or newer.

```sh
npm install
npm run web             # dev server in the browser
npm run android         # dev build on a connected phone (needs the Android SDK)
npm run check           # lint, typecheck and unit tests
npm run e2e             # web export plus Playwright smoke tests
scripts/android-compile.sh   # release APK into dist-android/
```

The alarm relies on a small native module (`modules/alarm-scallywag-native`), so it doesn't work in
Expo Go; use a development build or the APK. Without the module the app still runs, but alarms
only ring while it's open.

If you deploy the web build somewhere other than the root of a site, or on a host without a
fallback to `index.html`, deep links like `/settings` will 404 on reload. The app itself only
needs `/`.

[AGENTS.md](AGENTS.md) has the repo map, conventions, and the list of places where the port
deliberately differs from the original.

## Credits

The game, the alarm types and the clock face are EvilAlarm's, and the people who made them are
named in the app's About screen too. [CREDITS.md](CREDITS.md) has the full list: Christian
Pulvermacher for the original app and Blubbels, Olli Savolainen for Wakedo, and the photographers
and artists whose work is in the clock face, each with their licence. One of those photos is
licensed for non-commercial use only, which matters if this ever goes on sale.

## Licence

GPL-2.0-or-later, as the original. See [LICENSE](LICENSE).
