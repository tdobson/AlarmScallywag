/**
 * @fileoverview Hand angles and the cumulative (always the short way round) rotation.
 */
import {
  alarmAngle,
  HAND_SPRINGS,
  handAngles,
  hourAngle,
  nextCumulativeAngle,
} from './clock-angles';

describe('hand angles', () => {
  it('matches the Clock2.qml bindings', () => {
    const angles = handAngles(new Date(2026, 0, 1, 18, 7, 42));
    expect(angles).toEqual({ hour: 183.5, minute: 42, second: 252 });
  });

  it('folds 13..23 hours back onto the dial', () => {
    expect(hourAngle(15, 30)).toBe(105);
    expect(hourAngle(0, 0)).toBe(0);
  });

  it('points the alarm hand like an hour hand', () => {
    expect(alarmAngle({ hours: 7, minutes: 30 })).toBe(225);
  });
});

describe('nextCumulativeAngle', () => {
  it('moves forward across 12 o clock instead of spinning back', () => {
    expect(nextCumulativeAngle(354, 0)).toBe(360);
    expect(nextCumulativeAngle(714, 0)).toBe(720);
  });

  it('keeps counting whole turns', () => {
    let angle = 0;
    for (let second = 1; second <= 120; second++) {
      angle = nextCumulativeAngle(angle, (second % 60) * 6);
    }
    expect(angle).toBe(720);
  });

  it('takes the short way back when the time jumps backwards', () => {
    expect(nextCumulativeAngle(360 + 90, 60)).toBe(420);
  });

  it('stays put when the target is unchanged', () => {
    expect(nextCumulativeAngle(366, 6)).toBe(366);
  });
});

describe('HAND_SPRINGS', () => {
  it('converts the QML springs to stiffness and damping per second', () => {
    expect(HAND_SPRINGS.second).toEqual({ stiffness: 4375, damping: 37.5 });
    expect(HAND_SPRINGS.minute).toEqual({ stiffness: 125, damping: 12.5 });
    // damping: 6 is capped at 1 by Qt, which makes the hour hand critically damped.
    expect(HAND_SPRINGS.hour).toEqual({ stiffness: 937.5, damping: 62.5 });
  });
});
