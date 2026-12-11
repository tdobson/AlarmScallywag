/**
 * @fileoverview pickGame: a random game for each ring, fixed by the ring's start time; and
 * toggledGames: switching games on and off, always keeping one.
 */
import { pickGame, toggledGames } from './games';

describe('pickGame', () => {
  it('always picks the only game there is', () => {
    for (let t = 0; t < 50; t++) {
      expect(pickGame(['plop'], 1_700_000_000_000 + t * 86_400_000)).toBe('plop');
    }
  });

  it('gives the same ring the same game every time', () => {
    const startedAt = 1_765_000_123_456;
    expect(pickGame(['blubbels', 'plop'], startedAt)).toBe(
      pickGame(['blubbels', 'plop'], startedAt),
    );
  });

  it('picks each game on a fair share of mornings', () => {
    const picks = Array.from({ length: 400 }, (_, day) =>
      pickGame(['blubbels', 'plop'], 1_765_000_000_000 + day * 86_400_000 + day * 7_919),
    );
    const plop = picks.filter((game) => game === 'plop').length;

    expect(plop).toBeGreaterThan(140);
    expect(plop).toBeLessThan(260);
  });

  it('falls back to Blubbels for an empty list', () => {
    expect(pickGame([], 0)).toBe('blubbels');
  });
});

describe('toggledGames', () => {
  it('switches a game on, in the order of the games list', () => {
    expect(toggledGames(['plop'], 'blubbels', true)).toEqual(['blubbels', 'plop']);
    expect(toggledGames(['blubbels', 'plop'], 'plop', true)).toEqual(['blubbels', 'plop']);
  });

  it('switches a game off while another stays on', () => {
    expect(toggledGames(['blubbels', 'plop'], 'plop', false)).toEqual(['blubbels']);
  });

  it('is null when that would switch off the last game', () => {
    expect(toggledGames(['plop'], 'plop', false)).toBeNull();
  });
});
