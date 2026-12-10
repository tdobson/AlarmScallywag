/**
 * @fileoverview Plop constants. Plop is new in AlarmScallywag (not in EvilAlarm): bubbles are
 * dropped one at a time into the Blubbels board, and four or more of one colour touching pop.
 *
 * The bag size is tuned so the alarm's default target (500) fits Plop as well as Blubbels:
 * in 400 simulated games each, dropping every bubble on its own colour reached 500 in 98% of
 * games (median 567), the same with 30% of drops made at random in 66% (median 524), and
 * random drops in 1% (median 105).
 */

/** Rows filled at random when a game starts (the bottom of the board). */
export const PLOP_START_ROWS = 5;

/** Bubbles in the bag: one game is this many drops, unless the board fills up first. */
export const PLOP_BAG_SIZE = 85;

/** A group of this many touching bubbles of one colour pops. */
export const PLOP_POP_SIZE = 4;
