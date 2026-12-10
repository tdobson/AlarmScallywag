/**
 * @fileoverview Which game a ring of the game alarm plays. The pick is random but comes from the
 * ring's start time, so it is a pure function: the same ring always gets the same game, and a
 * session restored after the app was killed does not switch games under the player.
 */
import { createRng, randomInt } from '@/core/blubbels/rng';
import type { GameId } from '@/types/alarm.types';

/** One of `games` at random, seeded by the ring's start time. Blubbels when the list is empty. */
export function pickGame(games: readonly GameId[], startedAt: number): GameId {
  if (games.length === 0) return 'blubbels';
  return games[randomInt(createRng(startedAt), games.length)];
}
