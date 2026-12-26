/**
 * Exact next-card bust probability, from public information only.
 *
 * Metric: the chance that the very next individual card this player receives busts them
 * immediately. It is not the risk of a whole Flip Three or of the rest of the round.
 */
import { createDeck, faceOf, type Card, type Face, type NumberValue } from '../engine/cards';
import type { PublicPlayer, PublicView } from '../engine/publicView';

export type RemainingCounts = ReadonlyMap<Face, number>;

const FULL_DECK: RemainingCounts = countFaces(createDeck());

function countFaces(cards: Iterable<Card>): Map<Face, number> {
  const counts = new Map<Face, number>();
  for (const card of cards) counts.set(faceOf(card), (counts.get(faceOf(card)) ?? 0) + 1);
  return counts;
}

export const cardsInFrontOf = (p: PublicPlayer): Card[] => [
  ...p.numbers,
  ...p.modifiers,
  ...p.actions,
];

export const totalCards = (counts: RemainingCounts): number =>
  [...counts.values()].reduce((sum, n) => sum + n, 0);

/** Full deck minus the given known cards. */
export function subtractKnown(known: Iterable<Card>): RemainingCounts {
  const counts = new Map(FULL_DECK);
  for (const card of known) {
    const left = (counts.get(faceOf(card)) ?? 0) - 1;
    if (left < 0) throw new Error(`More copies of ${faceOf(card)} revealed than exist`);
    counts.set(faceOf(card), left);
  }
  return counts;
}

/**
 * Composition of the pile the next card will come from. The table and the discard pile are
 * known, so what is left must be the deck. An empty deck means the discard pile is next.
 */
export function drawableCounts(view: PublicView): RemainingCounts {
  if (view.deckCount === 0) return countFaces(view.discard);
  const counts = subtractKnown([...view.players.flatMap(cardsInFrontOf), ...view.discard]);
  if (totalCards(counts) !== view.deckCount) {
    throw new Error(`Card count mismatch: ${totalCards(counts)} unseen, ${view.deckCount} in deck`);
  }
  return counts;
}

export interface MatchCount {
  readonly value: NumberValue;
  readonly remaining: number;
}

export interface BustRisk {
  /** Exact chance of an immediate bust, 0..1. */
  readonly probability: number;
  /** Cards that would cause an immediate bust (0 while protected). */
  readonly bustCards: number;
  /** Cards matching the hand. While protected, these cost the Second Chance instead. */
  readonly duplicateCards: number;
  readonly totalCards: number;
  readonly protected: boolean;
  readonly matches: readonly MatchCount[];
}

/** The formula itself, separated so it can be tested on arbitrary pools. */
export function bustRiskFromCounts(
  hand: readonly NumberValue[],
  isProtected: boolean,
  pool: RemainingCounts,
): BustRisk {
  const matches = [...new Set(hand)]
    .sort((a, b) => a - b)
    .map((value) => ({ value, remaining: pool.get(`number:${value}`) ?? 0 }));
  const duplicateCards = matches.reduce((sum, m) => sum + m.remaining, 0);
  const bustCards = isProtected ? 0 : duplicateCards;
  const total = totalCards(pool);
  return {
    probability: total === 0 ? 0 : bustCards / total,
    bustCards,
    duplicateCards,
    totalCards: total,
    protected: isProtected,
    matches,
  };
}

/** Null when the player is out of the round and has no next card to fear. */
export function bustRisk(view: PublicView, playerIndex: number): BustRisk | null {
  const player = view.players[playerIndex];
  if (!player || player.status !== 'active') return null;
  return bustRiskFromCounts(
    player.numbers.map((c) => c.value),
    player.actions.some((c) => c.value === 'secondChance'),
    drawableCounts(view),
  );
}
