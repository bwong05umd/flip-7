import { createDeck, type Card, type Face, faceOf } from '../src/engine/cards';
import { applyMove, createGame, getPending } from '../src/engine/game';
import type { GameState, Move } from '../src/engine/state';

/** A new game whose deck is stacked so `faces` come off the top in order. Dealer is the last seat. */
export function stackedGame(players: number, faces: Face[], discard: Face[] = []): GameState {
  const rest = createDeck();
  const take = (face: Face): Card => {
    const i = rest.findIndex((c) => faceOf(c) === face);
    if (i < 0) throw new Error(`No ${face} left`);
    return rest.splice(i, 1)[0]!;
  };
  const top = faces.map(take);
  const discarded = discard.map(take);
  const names = Array.from({ length: players }, (_, i) => `P${i}`);
  return {
    ...createGame(names, 1),
    dealer: players - 1,
    turn: players - 1,
    dealQueue: names.map((_, i) => i),
    deck: [...rest, ...top.reverse()],
    discard: discarded,
  };
}

export const n = (v: number): Face => `number:${v}` as Face;
export const FREEZE: Face = 'action:freeze';
export const FLIP3: Face = 'action:flipThree';
export const SECOND: Face = 'action:secondChance';

/** Runs forced steps until a decision is needed. */
export function settle(state: GameState): GameState {
  let s = state;
  while (getPending(s).type === 'auto') s = applyMove(s, { type: 'auto' });
  return s;
}

/** Plays moves, running forced steps before and after each. */
export const playAll = (state: GameState, ...moves: Move[]): GameState =>
  moves.reduce((s, move) => settle(applyMove(s, move)), settle(state));

export const hit: Move = { type: 'hit' };
export const stay: Move = { type: 'stay' };
export const at = (target: number): Move => ({ type: 'target', target });

export const allCards = (s: GameState): Card[] => [
  ...s.deck,
  ...s.discard,
  ...s.players.flatMap((p) => [...p.numbers, ...p.modifiers, ...p.actions]),
];
