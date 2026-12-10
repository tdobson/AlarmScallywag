/**
 * @fileoverview The current time, updated once a second about 200 ms after the second changes,
 * like the tick timer in Clock2.qml (so a late timer never skips a second on the dial).
 *
 * Ported from EvilAlarm's qml/Clock2.qml: Olli Savolainen's Wakedo clock (2011, GPL-2.0-or-later),
 * built on the Qt clocks example, Copyright (C) 2011 Nokia Corporation and/or its subsidiary(-ies),
 * BSD licence (the full notice is in CREDITS.md).
 * SPDX-License-Identifier: GPL-2.0-or-later AND BSD-3-Clause
 */
import { useEffect, useState } from 'react';

const TICK_LAG_MS = 200;

function msUntilNextTick(date: Date): number {
  return 1000 - date.getMilliseconds() + TICK_LAG_MS;
}

export function useWallClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const date = new Date();
      setNow(date);
      timer = setTimeout(tick, msUntilNextTick(date));
    };
    timer = setTimeout(tick, msUntilNextTick(new Date()));
    return () => clearTimeout(timer);
  }, []);
  return now;
}
