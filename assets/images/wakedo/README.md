# Wakedo images

The art of the clock face on the Home card. It comes from the "Wakedo" interface that Olli
Savolainen (pilpi) designed for EvilAlarm in 2011 (Copyright (C) 2011 Olli Savolainen,
GPL-2.0-or-later), taken from `legacy/maemo/qml/` and renamed to kebab-case. The photo and
drawing credits come from `legacy/maemo/debian/copyright`. [CREDITS.md](../../../CREDITS.md) has
the full credits and licence notes.

| File              | From `legacy/maemo/qml/`                    | Credit                                                                                                                                                                                                 |
| ----------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `plain-bg.png`    | `plain-bg.png`                              | Olli Savolainen (pilpi), Wakedo                                                                                                                                                                        |
| `clock-face.png`  | cut out of `time-display-bg.png` (new file) | Alarm clock photo "Vintage Oversized Alarm Clock" by Julia at Winter's Moon, placed under the GPL with her permission (<http://www.wintersmoon.bigcartel.com/>); Wakedo composition by Olli Savolainen |
| `hour-hand.png`   | `hour.png`                                  | Olli Savolainen (pilpi), Wakedo                                                                                                                                                                        |
| `minute-hand.png` | `minute.png`                                | Olli Savolainen (pilpi), Wakedo                                                                                                                                                                        |
| `second-hand.png` | `second.png`                                | Olli Savolainen (pilpi), Wakedo                                                                                                                                                                        |
| `alarm-hand.png`  | `alarmHand.png`                             | Olli Savolainen (pilpi), Wakedo                                                                                                                                                                        |
| `bell.png`        | `bell.png`                                  | Bell photo by Douglas Sprott, CC BY-NC 2.0 (<http://www.flickr.com/photos/dugspr/5207065253/>). Non-commercial use only: see CREDITS.md                                                                |
| `page-corner.png` | `TimeDisplayCorner.png`                     | Paper corner by Benjamin Bois, public domain (<http://www.openclipart.org/detail/7660/paper-corner-by-benbois>), in Olli Savolainen's Wakedo corner                                                    |
| `wakedo-icon.png` | `Wakedo.png`                                | Olli Savolainen (pilpi), Wakedo                                                                                                                                                                        |

`second-hand.png` matches `second.png` of the Qt clocks example that `Clock2.qml` was built on
(same width, same pivot), so it is most likely Nokia's, under the BSD notice in CREDITS.md.

`clock-face.png` is the 320 x 424 clock area of `time-display-bg.png` (the box of `Clock2.qml` at
x 30), with `plain-bg.png` as the clean plate for the alpha mask. Drawn over `plain-bg.png` at
(30, 0) it gives back `time-display-bg.png`. See `src/components/wakedo/images.ts`.
