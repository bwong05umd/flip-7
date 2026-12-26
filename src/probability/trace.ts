/**
 * A step-by-step derivation of a BustRisk. It adds no second calculator: the numbers come from
 * bust.ts, and the trace fails loudly if "original − seen" does not reproduce them.
 */
import { copiesOfNumber, DECK_SIZE, type Face, type NumberValue } from '../engine/cards';
import type { BustRisk, RemainingCounts } from './bust';
import { complement, type Fraction } from './fraction';

/** Cards somebody could see, and where. */
export interface Observation {
  readonly label: string;
  readonly faces: readonly Face[];
}

export interface TraceTerm {
  readonly value: NumberValue;
  readonly original: number;
  readonly seen: readonly { readonly label: string; readonly count: number }[];
  readonly seenTotal: number;
  readonly remaining: number;
}

export interface Trace {
  readonly hand: readonly NumberValue[];
  readonly protected: boolean;
  readonly observations: readonly Observation[];
  readonly terms: readonly TraceTerm[];
  readonly deckSize: number;
  readonly seenTotal: number;
  /** Everything the next card could still be. */
  readonly remaining: RemainingCounts;
  /** Size of the sample space. */
  readonly outcomes: number;
  readonly duplicate: Fraction;
  readonly bust: Fraction;
  readonly noBust: Fraction;
  readonly probability: number;
}

export function buildTrace(
  risk: BustRisk,
  remaining: RemainingCounts,
  observations: readonly Observation[],
): Trace {
  const terms = risk.matches.map(({ value, remaining: left }): TraceTerm => {
    const face: Face = `number:${value}`;
    const seen = observations.flatMap(({ label, faces }) => {
      const count = faces.filter((f) => f === face).length;
      return count > 0 ? [{ label, count }] : [];
    });
    const seenTotal = seen.reduce((sum, s) => sum + s.count, 0);
    const original = copiesOfNumber(value);
    if (original - seenTotal !== left) {
      throw new Error(`Trace mismatch for ${value}: ${original} − ${seenTotal} ≠ ${left}`);
    }
    return { value, original, seen, seenTotal, remaining: left };
  });
  const seenTotal = observations.reduce((sum, o) => sum + o.faces.length, 0);
  if (DECK_SIZE - seenTotal !== risk.totalCards) {
    throw new Error(`Trace mismatch: ${DECK_SIZE} − ${seenTotal} ≠ ${risk.totalCards}`);
  }
  const bust = { num: risk.bustCards, den: risk.totalCards };
  return {
    hand: risk.matches.map((m) => m.value),
    protected: risk.protected,
    observations,
    terms,
    deckSize: DECK_SIZE,
    seenTotal,
    remaining,
    outcomes: risk.totalCards,
    duplicate: { num: risk.duplicateCards, den: risk.totalCards },
    bust,
    noBust: complement(bust),
    probability: risk.probability,
  };
}
