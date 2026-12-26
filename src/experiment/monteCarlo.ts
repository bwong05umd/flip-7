/**
 * Checks a calculated probability by drawing at random from the same sample space.
 * The pool comes from the derivation being tested, so theory and experiment share assumptions.
 */
import { numberOf } from '../analysis/scenario';
import { nextRandom } from '../engine/rng';
import type { Face, NumberValue } from '../engine/cards';
import type { RemainingCounts } from '../probability/bust';
import type { Trace } from '../probability/trace';

export interface Experiment {
  readonly title: string;
  readonly trace: Trace;
}

export interface Tally {
  readonly trials: number;
  readonly duplicates: number;
  readonly busts: number;
  /** Duplicates by number. */
  readonly byNumber: ReadonlyMap<NumberValue, number>;
  /** Running proportion of duplicates, sampled at growing trial counts. */
  readonly path: readonly { readonly trials: number; readonly proportion: number }[];
  readonly rng: number;
}

export const newTally = (seed: number): Tally => ({
  trials: 0,
  duplicates: 0,
  busts: 0,
  byNumber: new Map(),
  path: [],
  rng: seed | 0,
});

const expand = (pool: RemainingCounts): Face[] =>
  [...pool].flatMap(([face, n]) => Array.from({ length: n }, () => face));

/** Around 40 points per tenfold increase keeps the chart light at any size. */
const nextCheckpoint = (n: number): number => Math.max(n + 1, Math.ceil(n * 1.06));

/**
 * Runs more trials on top of a tally.
 *
 * With `hidden` above 0, each trial first sets that many random unseen cards aside, then draws
 * from the rest: the two-stage experiment behind the marginalisation argument.
 */
export function runTrials(trace: Trace, tally: Tally, trials: number, hidden = 0): Tally {
  const pool = expand(trace.remaining);
  const inDeck = pool.length - hidden;
  if (inDeck < 1) throw new Error('At least one card must stay in the deck');
  const held = new Set<number>(trace.hand);
  const byNumber = new Map(tally.byNumber);
  const path = [...tally.path];
  let { duplicates, busts, rng } = tally;
  let checkpoint = nextCheckpoint(path.at(-1)?.trials ?? 0);

  const pick = (from: number, to: number): number => {
    const [r, next] = nextRandom(rng);
    rng = next;
    return from + Math.floor(r * (to - from));
  };
  const end = tally.trials + trials;
  for (let t = tally.trials + 1; t <= end; t++) {
    // Partial Fisher–Yates: positions 0..hidden-1 become the cards set aside.
    for (let i = 0; i < hidden; i++) {
      const j = pick(i, pool.length);
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    const value = numberOf(pool[pick(hidden, pool.length)]!);
    if (value !== null && held.has(value)) {
      duplicates++;
      byNumber.set(value, (byNumber.get(value) ?? 0) + 1);
      if (!trace.protected) busts++;
    }
    if (t === checkpoint || t === end) {
      path.push({ trials: t, proportion: duplicates / t });
      checkpoint = nextCheckpoint(t);
    }
  }
  return { trials: end, duplicates, busts, byNumber, path, rng };
}

/** Standard error of a proportion after n trials. */
export const standardError = (p: number, n: number): number => Math.sqrt((p * (1 - p)) / n);
