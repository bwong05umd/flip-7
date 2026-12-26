import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/analysis/analyze';
import { emptySnapshot, patchPlayer, type Snapshot } from '../../src/analysis/scenario';
import { newTally, runTrials, standardError } from '../../src/experiment/monteCarlo';
import { complement, simplify } from '../../src/probability/fraction';
import { choose, marginalize } from '../../src/probability/hypergeometric';
import { bustRiskFromCounts } from '../../src/probability/bust';
import { buildTrace } from '../../src/probability/trace';
import { n } from '../helpers';

const hand = (...v: number[]): Snapshot => patchPlayer(emptySnapshot(3), 0, { faces: v.map(n) });

describe('fractions', () => {
  it('simplifies and complements', () => {
    expect(simplify({ num: 15, den: 50 })).toEqual({ num: 3, den: 10 });
    expect(simplify({ num: 0, den: 91 })).toEqual({ num: 0, den: 1 });
    expect(complement({ num: 15, den: 50 })).toEqual({ num: 35, den: 50 });
  });
});

describe('trace', () => {
  it('derives every term from entered cards', () => {
    const s = patchPlayer(hand(3, 7, 12), 1, { faces: [n(12), n(7), 'modifier:+4'] });
    const { trace } = analyze(s, 'table', 0)!;
    expect(trace.terms).toEqual([
      { value: 3, original: 3, seen: [{ label: 'You', count: 1 }], seenTotal: 1, remaining: 2 },
      {
        value: 7,
        original: 7,
        seen: [
          { label: 'You', count: 1 },
          { label: 'Player 2', count: 1 },
        ],
        seenTotal: 2,
        remaining: 5,
      },
      {
        value: 12,
        original: 12,
        seen: [
          { label: 'You', count: 1 },
          { label: 'Player 2', count: 1 },
        ],
        seenTotal: 2,
        remaining: 10,
      },
    ]);
    expect(trace).toMatchObject({
      deckSize: 94,
      seenTotal: 6,
      outcomes: 88,
      bust: { num: 17, den: 88 },
      noBust: { num: 71, den: 88 },
    });
    expect([...trace.remaining.values()].reduce((a, b) => a + b)).toBe(trace.outcomes);
    expect(trace.terms.reduce((a, t) => a + t.remaining, 0)).toBe(trace.duplicate.num);
  });

  it('refuses to explain numbers that do not add up', () => {
    const pool = new Map([[n(3), 2]]);
    expect(() => buildTrace(bustRiskFromCounts([3], false, pool), pool, [])).toThrow(/mismatch/);
  });
});

describe('marginalising over unrecorded cards', () => {
  it('counts combinations exactly', () => {
    expect(choose(5, 2)).toBe(10n);
    expect(choose(94, 7)).toBe(10235867928n);
    expect(choose(3, 4)).toBe(0n);
  });

  it('gives M/N for every possible deck size', () => {
    for (let inDeck = 1; inDeck <= 91; inDeck++) {
      const m = marginalize(91, 19, inDeck);
      expect(m.equalsDirect).toBe(true);
      expect(m.total).toBeCloseTo(19 / 91, 12);
      expect(m.rows.reduce((sum, r) => sum + r.weight, 0)).toBeCloseTo(1, 12);
    }
  });
});

describe('experiment', () => {
  const { trace } = analyze(hand(3, 7, 12), 'quick', 0)!;

  it.each([0, 30])('agrees with the calculation, hiding %i cards', (hidden) => {
    const trials = 60_000;
    const t = runTrials(trace, newTally(1), trials, hidden);
    const error = Math.abs(t.duplicates / trials - trace.probability);
    expect(error).toBeLessThan(4 * standardError(trace.probability, trials));
    expect([...t.byNumber.values()].reduce((a, b) => a + b)).toBe(t.duplicates);
    expect(t.busts).toBe(t.duplicates);
  });

  it('adds to earlier trials and keeps the path small', () => {
    const t = runTrials(trace, runTrials(trace, newTally(1), 1000), 99_000);
    expect(t.trials).toBe(100_000);
    expect(t.path.at(-1)).toEqual({ trials: 100_000, proportion: t.duplicates / 100_000 });
    expect(t.path.length).toBeLessThan(250);
  });

  it('records duplicates but no busts under Second Chance', () => {
    const s = patchPlayer(hand(), 0, { faces: [n(12), n(11), 'action:secondChance'] });
    const t = runTrials(analyze(s, 'quick', 0)!.trace, newTally(2), 5000);
    expect(t.busts).toBe(0);
    expect(t.duplicates).toBeGreaterThan(500);
  });
});
