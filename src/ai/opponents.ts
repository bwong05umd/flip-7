/**
 * Computer opponents. They decide from a PublicView, so they cannot see the deck order.
 * Difficulty changes only how much of the public information they bother to use.
 */
import type { ActionKind } from '../engine/cards';
import type { PublicPlayer, PublicView } from '../engine/publicView';
import { scoreHand, WINNING_SCORE } from '../engine/scoring';
import {
  bustRiskFromCounts,
  cardsInFrontOf,
  drawableCounts,
  subtractKnown,
  type RemainingCounts,
} from '../probability/bust';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type PersonalityId = 'conservative' | 'gambler' | 'balanced' | 'wildcard';

export interface Personality {
  readonly id: PersonalityId;
  readonly label: string;
  readonly blurb: string;
  /** How much a possible gain is worth relative to an equal loss. */
  readonly boldness: number;
  /** How strongly six unique numbers pull this player toward a seventh. */
  readonly flip7Drive: number;
  /** Random swing applied to boldness on every decision. */
  readonly jitter: number;
}

export const PERSONALITIES: Record<PersonalityId, Personality> = {
  conservative: {
    id: 'conservative',
    label: 'The Conservative',
    blurb: 'Banks points early',
    boldness: 0.6,
    flip7Drive: 0.3,
    jitter: 0.05,
  },
  gambler: {
    id: 'gambler',
    label: 'The Gambler',
    blurb: 'Always chasing seven',
    boldness: 2.1,
    flip7Drive: 1.8,
    jitter: 0.2,
  },
  balanced: {
    id: 'balanced',
    label: 'The Balanced Player',
    blurb: 'Weighs risk and reward',
    boldness: 1.05,
    flip7Drive: 0.8,
    jitter: 0.1,
  },
  wildcard: {
    id: 'wildcard',
    label: 'The Wildcard',
    blurb: 'Nobody knows, not even them',
    boldness: 1.3,
    flip7Drive: 1,
    jitter: 1,
  },
};

export interface Opponent {
  readonly personality: PersonalityId;
  readonly difficulty: Difficulty;
}

/** Uniform random number in [0, 1). */
export type Random = () => number;

const scoreOf = (p: PublicPlayer): number =>
  scoreHand(p.numbers, p.modifiers, p.status === 'busted').total;

const isProtected = (p: PublicPlayer): boolean => p.actions.some((c) => c.value === 'secondChance');

/**
 * easy:   remembers only the cards in its own hand
 * normal: also counts every card on the table, but forgets the discard pile
 * hard:   tracks everything that has been revealed
 */
export function believedCounts(
  view: PublicView,
  me: number,
  difficulty: Difficulty,
): RemainingCounts {
  if (difficulty === 'hard') return drawableCounts(view);
  const seen =
    difficulty === 'normal'
      ? view.players.flatMap(cardsInFrontOf)
      : cardsInFrontOf(view.players[me]!);
  return subtractKnown(seen);
}

function believedRisk(view: PublicView, counts: RemainingCounts, player: number): number {
  const p = view.players[player]!;
  return bustRiskFromCounts(
    p.numbers.map((c) => c.value),
    isProtected(p),
    counts,
  ).probability;
}

export function decideHitOrStay(
  view: PublicView,
  me: number,
  { personality: id, difficulty }: Opponent,
  random: Random,
): 'hit' | 'stay' {
  const personality = PERSONALITIES[id];
  const p = view.players[me]!;
  if (cardsInFrontOf(p).length === 0) return 'hit';

  const score = scoreOf(p);
  const rivals = view.players.filter((_, i) => i !== me);
  let boldness = personality.boldness + (random() * 2 - 1) * personality.jitter;

  if (difficulty !== 'easy') {
    const bestRival = Math.max(...rivals.map((r) => r.total + scoreOf(r)));
    const mine = p.total + score;
    // Nobody left who can catch up: take the win.
    const activeRival = rivals.some((r) => r.status === 'active');
    if (mine >= WINNING_SCORE && mine > bestRival && (!activeRival || difficulty === 'hard')) {
      return 'stay';
    }
    // A rival is about to win and staying now would lose: push harder.
    if (bestRival >= WINNING_SCORE && mine <= bestRival) boldness += 1.5;
  }

  const risk = believedRisk(view, believedCounts(view, me, difficulty), me);
  if (risk === 0) return 'hit';

  const uniques = p.numbers.length;
  const doubled = p.modifiers.some((c) => c.value === 'x2');
  const flip7Pull = uniques >= 5 ? personality.flip7Drive * 15 * ((uniques - 4) / 3) : 0;
  const typicalGain = 7 * (doubled ? 2 : 1) + flip7Pull;
  // Weaker players also misjudge the odds.
  const noise = difficulty === 'easy' ? 0.7 + random() * 0.6 : 1;
  return boldness * (1 - risk) * typicalGain > risk * noise * score ? 'hit' : 'stay';
}

export function chooseTarget(
  view: PublicView,
  me: number,
  card: ActionKind,
  options: readonly number[],
  { personality: id, difficulty }: Opponent,
  random: Random,
): number {
  const others = options.filter((i) => i !== me);
  if (others.length === 0) return options[0]!;
  const pickRandom = (): number => others[Math.floor(random() * others.length)]!;
  if (difficulty === 'easy' || (id === 'wildcard' && random() < 0.35)) return pickRandom();

  const maxBy = (value: (i: number) => number): number =>
    others.reduce((best, i) => (value(i) > value(best) ? i : best));
  const standing = (i: number): number => view.players[i]!.total + scoreOf(view.players[i]!);

  if (card === 'secondChance') return maxBy((i) => -standing(i));

  const counts = believedCounts(view, me, difficulty);
  if (card === 'freeze') {
    // Stop the front-runner, preferring one who has little banked and little risk of busting.
    return maxBy((i) => {
      const p = view.players[i]!;
      const upside = difficulty === 'hard' ? (1 - believedRisk(view, counts, i)) * 10 : 0;
      return p.total + upside - scoreOf(p) * (difficulty === 'hard' ? 0.5 : 0);
    });
  }

  // Three free cards are a gift while the hand is safe.
  const myself = view.players[me]!;
  const selfLimit = 0.04 + 0.05 * PERSONALITIES[id].boldness;
  const safeForMe = isProtected(myself) || believedRisk(view, counts, me) <= selfLimit;
  if (options.includes(me) && safeForMe) return me;
  return maxBy(
    (i) => believedRisk(view, counts, i) * (10 + scoreOf(view.players[i]!)) + standing(i) / 100,
  );
}

export const DIFFICULTY_BLURBS: Record<Difficulty, string> = {
  easy: 'Opponents only look at their own cards.',
  normal: 'Opponents also count cards on the table.',
  hard: 'Opponents track every card revealed, including discards.',
};
