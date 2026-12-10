# Credits

AlarmScallywag is based on EvilAlarm. Almost everything that makes it what it is (the idea, the
alarm types, the Blubbels game, the Wakedo clock face and its artwork) was made for EvilAlarm by
the people below. This port rewrote it in TypeScript for Android and the web; the original source
is kept, unchanged, in [`legacy/maemo/`](legacy/maemo/).

The app shows the same credits on its About screen (`src/screens/about/credits.ts`). If you change
one, change the other.

## EvilAlarm

- **Christian Pulvermacher** wrote EvilAlarm for Maemo on the Nokia N900, working on it from
  2010 to 2016: the app, the alarm types (Normal, Blubbels, Movement) and the Blubbels game.
  Copyright (C) 2007-2011 Christian Pulvermacher; most source files say Copyright (C) 2010.
- **Olli Savolainen**, known as pilpi, did the UI design, development and user testing (as
  EvilAlarm's own About box puts it). That is the "Wakedo" interface: the photo clock that turns
  over to the alarm settings, its QML, its artwork, and the Debian/Harmattan packaging.
  Copyright (C) 2011 Olli Savolainen.

- Upstream repository: <https://github.com/cpulvermacher/EvilAlarm>
- The Wakedo redesign, with screenshots: <http://www.pilpi.net/software/evilalarm/>

EvilAlarm is licensed under the GNU General Public License, version 2 or (at your option) any
later version, and so is AlarmScallywag (GPL-2.0-or-later, see [LICENSE](LICENSE)).

Source files that port code or art from EvilAlarm say so in their header, with the original file
and its copyright holder, and carry an `SPDX-License-Identifier` line.

## Artwork

These are the images from EvilAlarm that are still in use, as listed in
`legacy/maemo/debian/copyright`. Where each file in `assets/images/wakedo/` came from is in
[its README](assets/images/wakedo/README.md).

| Artwork                                            | By                                                                              | Licence                                              | Source                                                           | Used in                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Alarm clock photo, "Vintage Oversized Alarm Clock" | Julia at Winter's Moon                                                          | Permission granted to place it under the GPL         | <http://www.wintersmoon.bigcartel.com/>                          | `clock-face.png`, cut out of Wakedo's `time-display-bg.png`                                                |
| Bell photo                                         | Douglas Sprott                                                                  | CC BY-NC 2.0 (Attribution-NonCommercial 2.0 Generic) | <http://www.flickr.com/photos/dugspr/5207065253/>                | `bell.png`                                                                                                 |
| Paper corner                                       | Benjamin Bois                                                                   | Public domain                                        | <http://www.openclipart.org/detail/7660/paper-corner-by-benbois> | `page-corner.png`                                                                                          |
| Program icon                                       | Derived from the Crystal Project Icons, Copyright (c) 2006-2007 Everaldo Coelho | LGPL                                                 | <http://www.everaldo.com/crystal/>                               | The app icons in `assets/` (see below)                                                                     |
| Clock hands, background, Wakedo icon               | Olli Savolainen (pilpi), for Wakedo                                             | GPL-2.0-or-later, as EvilAlarm                       | `legacy/maemo/qml/`                                              | `hour-hand.png`, `minute-hand.png`, `second-hand.png`, `alarm-hand.png`, `plain-bg.png`, `wakedo-icon.png` |

### The app icon

`assets/icon.png`, `assets/favicon.png`, `assets/splash-icon.png`,
`assets/android-icon-foreground.png` and `assets/android-icon-monochrome.png` were made from
EvilAlarm's own icon, `legacy/maemo/icons/evilalarm.png` (the adaptive icon's background layer is
just the app's background colour). That icon was derived from the Crystal Project Icons by
Everaldo Coelho (Copyright (c) 2006-2007, LGPL), so ours are too.

### The bell photo is non-commercial only

The bell in the corner of the clock face is Douglas Sprott's photo under CC BY-NC 2.0, which
does not allow commercial use. That is fine for a free app. Before AlarmScallywag is sold, or
shipped with ads or anything else that makes money, the bell has to be replaced (or a separate
licence obtained from the photographer). Nothing else in this list has that restriction.

### No longer used

The metal ball of the original alarm settings switch (Alexandre Duret-Lutz, CC BY-SA 2.0) is
not in this port: the settings side of the card is a standard Material page instead.

## Code from elsewhere

The Wakedo clock (`legacy/maemo/qml/Clock2.qml`, ported in `src/components/wakedo/AnalogClock.tsx`,
`clock-angles.ts`, `useSpringAngle.ts` and `useWallClock.ts`) was built on the clocks example
that came with Qt. That example carries this notice, which the app also shows in full on its
About screen (under "Qt clocks example licence"), as clause 2 asks for binaries:

```
Copyright (C) 2011 Nokia Corporation and/or its subsidiary(-ies).
All rights reserved.
Contact: Nokia Corporation (qt-info@nokia.com)

This file is part of the examples of the Qt Toolkit.

You may use this file under the terms of the BSD license as follows:

"Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:
  * Redistributions of source code must retain the above copyright
    notice, this list of conditions and the following disclaimer.
  * Redistributions in binary form must reproduce the above copyright
    notice, this list of conditions and the following disclaimer in
    the documentation and/or other materials provided with the
    distribution.
  * Neither the name of Nokia Corporation and its Subsidiary(-ies) nor
    the names of its contributors may be used to endorse or promote
    products derived from this software without specific prior written
    permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE."
```

The second hand, `second.png` in the original (`second-hand.png` here), has the same 5 pixel
width and the same pivot (2.5, 80) as `second.png` in that Qt example, so it most likely comes from
the example too and falls under the same notice. The hour and minute hands have different sizes
and pivots and look redrawn for Wakedo.

The same notice sits on `Spinner.qml` and `Switch.qml` in the original. Those were the hour and
minute wheels and the switch of the old settings page, which this port does not use.

The seeded random numbers for Blubbels (`src/core/blubbels/rng.ts`) use mulberry32 by Tommy
Ettinger, which is public domain.

## Libraries

AlarmScallywag uses Expo, React Native, React Native Paper and other open-source libraries (see
`package.json`). Each keeps its own licence, which you'll find in its package under
`node_modules/`.
