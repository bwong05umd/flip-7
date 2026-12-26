import { describe, expect, it } from 'vitest';
import type { Face, NumberValue } from '../../src/engine/cards';
import { applyMove } from '../../src/engine/game';
import { toPublicView } from '../../src/engine/publicView';
import { shuffle } from '../../src/engine/rng';
import { bustRisk, bustRiskFromCounts } from '../../src/probability/bust';
import { formatPercent, riskLevel } from '../../src/session/format';
import { hit, n, playAll, SECOND, settle, stackedGame, stay } from '../helpers';

const pool = (counts: Record<number, number>, others: number) =>
  new Map<Face, number>([
    ...Object.entries(counts).map(([v, c]) => [n(Number(v)), c] as [Face, number]),
    ['action:freeze', others],
  ]);
const hand: NumberValue[] = [3, 7, 12];

describe('formula (specification fixture)', () => {
  it('gives 15/50 = 30%', () => {
    const r = bustRiskFromCounts(hand, false, pool({ 3: 2, 7: 5, 12: 8 }, 35));
    expect(r).toMatchObject({ bustCards: 15, totalCards: 50 });
    expect(r.probability).toBe(0.3);
  });

  it('falls to 14/49 when an opponent takes a 12', () => {
    const r = bustRiskFromCounts(hand, false, pool({ 3: 2, 7: 5, 12: 7 }, 35));
    expect(r.probability).toBeCloseTo(0.285714, 6);
    expect(formatPercent(r.probability)).toBe('28.6%');
  });

  it('rises to 15/49 when an opponent takes a harmless card', () => {
    const r = bustRiskFromCounts(hand, false, pool({ 3: 2, 7: 5, 12: 8 }, 34));
    expect(r.probability).toBeCloseTo(15 / 49, 12);
    expect(r.probability).toBeGreaterThan(0.3);
  });

  it('separates duplicates from busts under Second Chance', () => {
    const r = bustRiskFromCounts(hand, true, pool({ 3: 2, 7: 5, 12: 8 }, 35));
    expect(r).toMatchObject({ probability: 0, bustCards: 0, duplicateCards: 15, protected: true });
  });
});

describe('live games', () => {
  const risk = (s: Parameters<typeof toPublicView>[0], p = 0) => bustRisk(toPublicView(s), p);

  it('counts opponents’ cards', () => {
    const s = settle(stackedGame(3, [n(12), n(12), n(5)]));
    expect(risk(s)).toMatchObject({ bustCards: 10, totalCards: 91 });
  });

  it('counts busted players’ cards and discards', () => {
    const s = playAll(stackedGame(2, [n(12), n(12), n(3), n(12)], [n(12), n(4)]), hit, hit);
    expect(s.players[1]!.status).toBe('busted');
    // 12s: three on the table, one discarded. 3s: one on the table.
    expect(risk(s)).toMatchObject({ bustCards: 8 + 2, totalCards: 94 - 6 });
  });

  it('keeps last round’s cards out of the pool', () => {
    let s = playAll(stackedGame(2, [n(12), n(12), n(12), n(4)]), stay, stay);
    s = settle(applyMove(s, { type: 'nextRound' }));
    // Dealer is now P0, so P1 is dealt the 12 and P0 the 4.
    expect(risk(s, 1)).toMatchObject({ bustCards: 12 - 3, totalCards: 90 });
  });

  it('puts discards back after a reshuffle', () => {
    const base = settle(stackedGame(2, [n(12), n(1), n(3)]));
    const before = { ...base, deck: base.deck.slice(-1), discard: base.deck.slice(0, -1) };
    expect(risk(before)).toMatchObject({ bustCards: 0, totalCards: 1 });
    const after = applyMove(before, hit);
    expect(risk(after)).toMatchObject({ bustCards: 11 + 2, totalCards: 91 });
  });

  it('tracks Second Chance being gained and spent', () => {
    const gained = playAll(stackedGame(2, [n(12), n(1), SECOND, n(2), n(12)]), hit, hit);
    expect(risk(gained)).toMatchObject({ probability: 0, duplicateCards: 11 });
    const spent = applyMove(gained, hit);
    expect(risk(spent)).toMatchObject({ protected: false, bustCards: 10, totalCards: 89 });
  });

  it('is undefined for a player who left the round', () => {
    expect(risk(playAll(stackedGame(2, [n(12), n(1)]), stay))).toBeNull();
  });

  it('does not depend on hidden deck order', () => {
    const s = playAll(stackedGame(4, [n(12), n(7), n(9), n(3), n(8)]), hit);
    const expected = risk(s);
    for (let seed = 0; seed < 50; seed++) {
      expect(risk({ ...s, deck: shuffle(s.deck, seed)[0] })).toEqual(expected);
    }
    expect(JSON.stringify(toPublicView(s))).not.toContain(s.deck.at(-1)!.id);
  });

  it('fails loudly if the counts do not add up', () => {
    const view = toPublicView(settle(stackedGame(2, [n(12), n(1)])));
    expect(() => bustRisk({ ...view, deckCount: 50 }, 0)).toThrow(/mismatch/);
  });
});

it('uses the specified colour thresholds', () => {
  expect([0, 0.1999, 0.2, 0.3999, 0.4, 0.5999, 0.6, 1].map(riskLevel)).toEqual([
    'low',
    'low',
    'medium',
    'medium',
    'high',
    'high',
    'extreme',
    'extreme',
  ]);
});
