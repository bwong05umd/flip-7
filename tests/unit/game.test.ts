import { describe, expect, it } from 'vitest';
import { applyMove, getPending, IllegalMoveError, roundScore } from '../../src/engine/game';
import type { GameState } from '../../src/engine/state';
import { at, FLIP3, FREEZE, hit, n, playAll, SECOND, settle, stackedGame, stay } from '../helpers';

const values = (s: GameState, p: number) => s.players[p]!.numbers.map((c) => c.value);

describe('dealing and turns', () => {
  it('deals left of the dealer first, then offers turns in the same order', () => {
    let s = settle(stackedGame(3, [n(1), n(2), n(3), n(4)]));
    expect([0, 1, 2].map((p) => values(s, p))).toEqual([[1], [2], [3]]);
    expect(getPending(s)).toMatchObject({ type: 'hitOrStay', player: 0, canStay: true });
    s = applyMove(s, hit);
    expect(values(s, 0)).toEqual([1, 4]);
    expect(getPending(s)).toMatchObject({ player: 1 });
  });

  it('skips players who have left the round', () => {
    const s = playAll(stackedGame(3, [n(1), n(2), n(3), n(4), n(5)]), hit, stay, hit);
    expect(getPending(s)).toMatchObject({ player: 0 });
    expect(getPending(playAll(s, stay))).toMatchObject({ player: 2 });
  });

  it('makes a player with no cards hit', () => {
    // P0 is dealt Freeze and plays it on P1, leaving P0 with nothing.
    const s = playAll(stackedGame(3, [FREEZE, n(3)]), at(1));
    expect(getPending(s)).toEqual({ type: 'hitOrStay', player: 0, canStay: false });
    expect(() => applyMove(s, stay)).toThrow(IllegalMoveError);
  });

  it('does not deal in a player frozen before their first card', () => {
    const s = playAll(stackedGame(3, [FREEZE, n(3)]), at(1));
    expect(s.players[1]).toMatchObject({ status: 'frozen', numbers: [] });
    expect(values(s, 2)).toEqual([3]);
  });

  it('still deals a card to a player who already took a Flip Three', () => {
    const s = playAll(stackedGame(3, [FLIP3, n(3), n(4), n(5), n(6), n(7)]), at(1));
    expect(values(s, 1)).toEqual([3, 4, 5, 6]);
    expect(values(s, 2)).toEqual([7]);
  });

  it('rejects moves that do not fit the situation', () => {
    const s = settle(stackedGame(2, [n(1), n(2)]));
    for (const move of [{ type: 'auto' }, at(1), { type: 'nextRound' }] as const) {
      expect(() => applyMove(s, move)).toThrow(IllegalMoveError);
    }
  });
});

describe('busting and Second Chance', () => {
  it('busts on a duplicate and scores zero', () => {
    const s = playAll(stackedGame(2, [n(12), n(2), n(12)]), hit);
    expect(s.players[0]).toMatchObject({ status: 'busted', bustCardId: 'n12-1' });
    expect(roundScore(s.players[0]!)).toBe(0);
  });

  it('spends Second Chance on a duplicate and ends the turn', () => {
    const s = playAll(stackedGame(2, [n(12), n(2), SECOND, n(3), n(12)]), hit, hit, hit);
    expect(s.players[0]).toMatchObject({ status: 'active', actions: [] });
    expect(values(s, 0)).toEqual([12]);
    expect(s.discard).toHaveLength(2);
    expect(getPending(s)).toMatchObject({ player: 1 });
  });

  it('passes an extra Second Chance only to active players without one', () => {
    const s = playAll(stackedGame(3, [SECOND, SECOND, n(1), SECOND]), hit);
    // P0 has one, P1 has one, so P2 is the forced recipient.
    expect(s.players.map((p) => p.actions.length)).toEqual([1, 1, 1]);
  });

  it('lets the player choose between several recipients', () => {
    const s = playAll(stackedGame(3, [SECOND, n(5), n(1), SECOND]), hit);
    expect(getPending(s)).toMatchObject({ type: 'chooseTarget', player: 0, options: [1, 2] });
  });

  it('discards an extra nobody can take', () => {
    const s = playAll(stackedGame(2, [SECOND, SECOND, SECOND]), hit);
    expect(s.players.map((p) => p.actions.length)).toEqual([1, 1]);
    expect(s.discard).toHaveLength(1);
  });

  it('does not protect against Freeze', () => {
    const s = playAll(stackedGame(2, [SECOND, n(5), n(6), FREEZE]), hit, hit, at(0));
    expect(s.players[0]!.status).toBe('frozen');
  });
});

describe('action cards', () => {
  it('banks points on Freeze', () => {
    const s = playAll(stackedGame(3, [n(9), n(2), n(3), FREEZE]), hit, at(0));
    expect(s.players[0]!.status).toBe('frozen');
    expect(roundScore(s.players[0]!)).toBe(9);
  });

  it('forces the last active player to target themself', () => {
    const s = playAll(stackedGame(2, [n(9), n(2), n(4), FREEZE]), hit, stay, hit);
    expect(s.phase).toBe('roundOver');
    expect(s.players[0]!.status).toBe('frozen');
  });

  it('stops Flip Three on a bust and drops set-aside cards', () => {
    const s = playAll(stackedGame(3, [n(5), n(2), n(3), FLIP3, FREEZE, n(2)]), hit, at(1));
    expect(s.players[1]).toMatchObject({ status: 'busted' });
    expect(s.stack).toEqual([]);
    expect(s.players.filter((p) => p.status === 'frozen')).toHaveLength(0);
    expect(getPending(s)).toMatchObject({ type: 'hitOrStay', player: 2 });
  });

  it('resolves set-aside cards in order after all three, chosen by the drawer', () => {
    let s = playAll(
      stackedGame(3, [n(5), n(2), n(3), FLIP3, FREEZE, FLIP3, n(9), n(10), n(11), n(12)]),
      hit,
      at(1),
    );
    expect(values(s, 1)).toEqual([2, 9]);
    expect(getPending(s)).toMatchObject({
      type: 'chooseTarget',
      player: 1,
      card: { value: 'freeze' },
    });
    // P1 freezes themself, but still gets to play the Flip Three on someone active.
    s = playAll(s, at(1));
    expect(getPending(s)).toMatchObject({
      type: 'chooseTarget',
      player: 1,
      card: { value: 'flipThree' },
      options: [0, 2],
    });
    s = playAll(s, at(2));
    expect(values(s, 2)).toEqual([3, 10, 11, 12]);
    expect(getPending(s)).toMatchObject({ type: 'hitOrStay', player: 2 });
  });

  it('uses a Second Chance found mid Flip Three and counts the duplicate', () => {
    const s = playAll(stackedGame(2, [n(5), n(2), FLIP3, SECOND, n(5), n(8), n(9)]), hit, at(0));
    expect(s.players[0]).toMatchObject({ status: 'active', bustCardId: null });
    expect(values(s, 0)).toEqual([5, 8]);
  });
});

describe('round and game end', () => {
  const toSeven = [n(1), n(9), n(2), n(3), n(4), n(5), n(6), n(7)];

  it('ends the round at once on seven uniques and scores active players', () => {
    let s = playAll(stackedGame(2, [n(1), n(9), FLIP3, n(2), n(3), n(4)]), hit, at(0));
    expect(values(s, 0)).toHaveLength(4);
    s = playAll(stackedGame(2, toSeven), hit, stay, hit, hit, hit, hit, hit);
    expect(s).toMatchObject({ phase: 'roundOver', flip7By: 0 });
    expect(s.players.map((p) => p.total)).toEqual([28 + 15, 9]);
  });

  it('stops Flip Three early on a Flip 7', () => {
    const s = playAll(
      stackedGame(2, [n(1), n(9), n(2), n(3), n(4), n(5), n(6), FLIP3, n(7), n(8)]),
      hit,
      stay,
      hit,
      hit,
      hit,
      hit,
      hit,
    );
    expect(s).toMatchObject({ phase: 'roundOver', flip7By: 0, stack: [] });
    expect(values(s, 0)).toHaveLength(7);
  });

  it('sets round cards aside without reshuffling and passes the deal left', () => {
    const over = playAll(stackedGame(2, [n(1), n(9)]), stay, stay);
    const next = applyMove(over, { type: 'nextRound' });
    expect(next).toMatchObject({ round: 2, dealer: 0 });
    expect(next.deck).toEqual(over.deck);
    expect(next.discard).toHaveLength(2);
    expect(next.players.every((p) => p.numbers.length === 0 && p.status === 'active')).toBe(true);
  });

  it('reshuffles only the discard pile mid-round', () => {
    const base = settle(stackedGame(2, [n(1), n(9), n(12)], [n(5), n(6), n(7)]));
    // Leave one card in the deck; everything else is already discarded.
    const s = {
      ...base,
      deck: base.deck.slice(-1),
      discard: [...base.discard, ...base.deck.slice(0, -1)],
    };
    const after = applyMove(s, hit);
    expect(after.events.at(-1)).toMatchObject({ type: 'reshuffle', count: s.discard.length });
    expect(after.discard).toEqual([]);
    expect(new Set(after.deck.map((c) => c.id))).toEqual(new Set(s.discard.map((c) => c.id)));
    expect(values(after, 0)).toEqual([1, 12]);
  });

  const withTotals = (s: GameState, ...totals: number[]): GameState => ({
    ...s,
    players: s.players.map((p, i) => ({ ...p, total: totals[i]! })),
  });

  it('gives the win to the highest total at 200 or more', () => {
    const s = playAll(withTotals(stackedGame(2, [n(1), n(9)]), 199, 195), stay, stay);
    expect(s).toMatchObject({ phase: 'gameOver', winner: 1 });
    expect(getPending(s)).toEqual({ type: 'gameOver' });
  });

  it('plays on when the leaders are tied', () => {
    const s = playAll(withTotals(stackedGame(2, [n(1), n(9)]), 203, 195), stay, stay);
    expect(s).toMatchObject({ phase: 'roundOver', winner: null });
  });
});
