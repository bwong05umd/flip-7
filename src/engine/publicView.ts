import type { ActionCard, Card, ModifierCard, NumberCard } from './cards';
import type { GameState, PlayerStatus } from './state';

export interface PublicPlayer {
  readonly name: string;
  readonly status: PlayerStatus;
  readonly numbers: readonly NumberCard[];
  readonly modifiers: readonly ModifierCard[];
  readonly actions: readonly ActionCard[];
  readonly total: number;
}

/**
 * What anyone sitting at the table can see. Every card in Flip 7 is dealt face up, so the only
 * hidden information is the order of the deck. This type deliberately has no field for it.
 */
export interface PublicView {
  readonly players: readonly PublicPlayer[];
  /** Everything here was revealed before it was discarded. */
  readonly discard: readonly Card[];
  readonly deckCount: number;
}

export function toPublicView(state: GameState): PublicView {
  return {
    players: state.players.map(({ name, status, numbers, modifiers, actions, total }) => ({
      name,
      status,
      numbers,
      modifiers,
      actions,
      total,
    })),
    discard: state.discard,
    deckCount: state.deck.length,
  };
}
