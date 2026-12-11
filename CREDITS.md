# Credits

Wakeypop is based on EvilAlarm. Almost everything that makes it what it is (the idea, the
alarm types, the Blubbels game) was made for EvilAlarm by the people below. This port rewrote it
in TypeScript for Android and the web; the original source is kept, unchanged, in
[`legacy/maemo/`](legacy/maemo/).

The app shows the same credits on its About screen (`src/screens/about/credits.ts`). If you change
one, change the other.

## EvilAlarm

- **Christian Pulvermacher** wrote EvilAlarm for Maemo on the Nokia N900, working on it from
  2010 to 2016: the app, the alarm types (Normal, Blubbels, Movement) and the Blubbels game.
  Copyright (C) 2007-2011 Christian Pulvermacher; most source files say Copyright (C) 2010.
- **Olli Savolainen**, known as pilpi, did the UI design, development and user testing (as
  EvilAlarm's own About box puts it). That is the "Wakedo" interface: the photo clock that turns
  over to the alarm settings, its QML, its artwork, and the Debian/Harmattan packaging.
  Copyright (C) 2011 Olli Savolainen. Earlier versions of this port carried the Wakedo clock as
  the home screen; it has since given way to a standard alarm list, but the app's colours
  (`src/constants/theme.ts`) are still Wakedo's.

- Upstream repository: <https://github.com/cpulvermacher/EvilAlarm>
- The Wakedo redesign, with screenshots: <http://www.pilpi.net/software/evilalarm/>

EvilAlarm is licensed under the GNU General Public License, version 2 or (at your option) any
later version, and so is Wakeypop (GPL-2.0-or-later, see [LICENSE](LICENSE)).

Source files that port code or art from EvilAlarm say so in their header, with the original file
and its copyright holder, and carry an `SPDX-License-Identifier` line.

## Artwork

None of EvilAlarm's images ship in the app any more. The only artwork is the app icon.

### The app icon

The app icon is a clock made of the game's bubbles: an amber bubble for the body, a red and a
blue one for the bells, grey ones for the hammer and the feet. It was drawn for this app and is
dedicated to the public domain under CC0 1.0. The sources are the SVG files in
[`assets/icon/`](assets/icon/); `scripts/render-icons.mjs` renders them to `assets/icon.png`,
`assets/favicon.png`, `assets/splash-icon.png` and the three `assets/android-icon-*.png` layers.

### No longer used

These were in the app at one time and have gone. The originals stay in `legacy/maemo/`, with
their notices in `legacy/maemo/debian/copyright`.

- The Wakedo clock face, removed when the home screen became an alarm list:
  - the alarm clock photo, "Vintage Oversized Alarm Clock", by Julia at Winter's Moon, used with
    her permission to place it under the GPL (<http://www.wintersmoon.bigcartel.com/>);
  - the paper corner by Benjamin Bois, public domain
    (<http://www.openclipart.org/detail/7660/paper-corner-by-benbois>);
  - the clock hands, background and Wakedo icon by Olli Savolainen (pilpi), GPL-2.0-or-later;
  - a bell for the page corner, drawn for this port (CC0), which had itself replaced the
    original's bell photo by Douglas Sprott, CC BY-NC 2.0
    (<http://www.flickr.com/photos/dugspr/5207065253/>).
- Metal ball of the original alarm settings switch, Alexandre Duret-Lutz, CC BY-SA 2.0.
- EvilAlarm's program icon (`legacy/maemo/icons/evilalarm.png`), derived from the Crystal Project
  Icons, Copyright (c) 2006-2007 Everaldo Coelho, LGPL (<http://www.everaldo.com/crystal/>). The
  app icons were made from it until the bubble clock above replaced them.

## Code from elsewhere

The seeded random numbers for the bubble games (`src/core/blubbels/rng.ts`) use mulberry32 by
Tommy Ettinger, which is public domain.

The Wakedo clock (`legacy/maemo/qml/Clock2.qml`) and the wheels and switch of the original
settings page (`Spinner.qml`, `Switch.qml`) were built on the clocks example that came with Qt,
under Nokia's BSD licence. This port no longer contains anything ported from them, so that notice
is no longer needed outside `legacy/maemo/`, where those files keep it.

## Libraries

Wakeypop uses Expo, React Native, React Native Paper and other open-source libraries (see
`package.json`). Each keeps its own licence, which you'll find in its package under
`node_modules/`.
