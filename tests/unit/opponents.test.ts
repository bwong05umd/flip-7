import { describe, expect, it } from 'vitest';
import {
  chooseTarget,
  decideHitOrStay,
  type Difficulty,
  type PersonalityId,
} from '../../src/ai/opponents';
import type { ActionCard, ModifierCard, NumberCard } from '../../src/engine/cards';
import type { PublicPlayer, PublicView } from '../../src/engine/publicView';
import { nextRandom } from '../../src/engine/rng';

const player = (
  numbers: number[],
  extra: Partial<PublicPlayer> & { shield?: boolean } = {},
): PublicPlayer => ({
  name: 'x',
  status: 'active',
  numbers: numbers.map((v) => ({ id: `n${v}`, type: 'number', value: v }) as NumberCard),
  modifiers: [] as ModifierCard[],
  actions: extra.shield ? [{ id: 's', type: 'action', value: 'secondChance' } as ActionCard] : [],
  total: 0,
  ...extra,
});
const view = (...players: PublicPlayer[]): PublicView => ({
  players,
  discard: [],
  deckCount: 94 - players.reduce((t, p) => t + p.numbers.length + p.actions.length, 0),
});
const rng = (seed: number) => () => {
  const [v, s] = nextRandom(seed);
  seed = s;
  return v;
};
const hitRate = (v: PublicView, personality: PersonalityId, difficulty: Difficulty = 'hard') => {
  const random = rng(7);
  let hits = 0;
  for (let i = 0; i < 400; i++) {
    if (decideHitOrStay(v, 0, { personality, difficulty }, random) === 'hit') hits++;
  }
  return hits / 400;
};

describe('personalities', () => {
  const middling = view(player([12, 9, 4]), player([5]));

  it('orders by appetite for risk', () => {
    expect(hitRate(middling, 'conservative')).toBe(0);
    expect(hitRate(middling, 'gambler')).toBe(1);
  });

  it('makes the wildcard inconsistent', () => {
    const rate = hitRate(middling, 'wildcard');
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.9);
  });

  it('always hits when protected or empty-handed', () => {
    expect(hitRate(view(player([12, 11, 10], { shield: true }), player([5])), 'conservative')).toBe(
      1,
    );
    expect(hitRate(view(player([]), player([5])), 'conservative')).toBe(1);
  });

  it('banks a winning score on hard', () => {
    expect(hitRate(view(player([12, 1], { total: 190 }), player([5])), 'gambler')).toBe(0);
  });
});

describe('targeting', () => {
  const pick = (v: PublicView, card: 'freeze' | 'flipThree' | 'secondChance', options: number[]) =>
    chooseTarget(v, 0, card, options, { personality: 'balanced', difficulty: 'hard' }, rng(1));

  it('freezes the leader, never itself while others are active', () => {
    const v = view(player([5]), player([3], { total: 150 }), player([4], { total: 20 }));
    expect(pick(v, 'freeze', [0, 1, 2])).toBe(1);
    expect(pick(v, 'freeze', [0])).toBe(0);
  });

  it('keeps Flip Three when safe and sends it to a risky rival otherwise', () => {
    expect(pick(view(player([1]), player([12, 11])), 'flipThree', [0, 1])).toBe(0);
    expect(
      pick(view(player([12, 9]), player([2]), player([11, 10, 8])), 'flipThree', [0, 1, 2]),
    ).toBe(2);
  });

  it('gives a spare Second Chance to the weakest rival', () => {
    const v = view(player([5]), player([3], { total: 150 }), player([4], { total: 20 }));
    expect(pick(v, 'secondChance', [1, 2])).toBe(2);
  });
});
