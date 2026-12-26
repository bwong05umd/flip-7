import type { ActionCard, Card, ModifierCard, NumberCard } from './cards';

export type PlayerStatus = 'active' | 'stayed' | 'frozen' | 'busted';
export type Phase = 'dealing' | 'playing' | 'roundOver' | 'gameOver';

export interface Player {
  readonly name: string;
  readonly status: PlayerStatus;
  readonly numbers: readonly NumberCard[];
  readonly modifiers: readonly ModifierCard[];
  /** Action cards lying in front of this player (Freeze and Flip Three stay until round end). */
  readonly actions: readonly ActionCard[];
  /** The duplicate that busted the player; also present in `numbers`. */
  readonly bustCardId: string | null;
  /** Accumulated score from finished rounds. */
  readonly total: number;
  /** One entry per finished round. */
  readonly roundScores: readonly number[];
}

/** Unfinished business, resolved last-in first-out before normal play continues. */
export type Frame =
  | {
      readonly kind: 'flipThree';
      readonly player: number;
      readonly remaining: number;
      readonly setAside: readonly ActionCard[];
    }
  | { readonly kind: 'target'; readonly chooser: number; readonly card: ActionCard };

export interface GameState {
  /** Increments with every move, so stale or duplicate UI input can be rejected. */
  readonly version: number;
  readonly rng: number;
  readonly phase: Phase;
  readonly round: number;
  readonly dealer: number;
  readonly players: readonly Player[];
  /** HIDDEN ORDER. The last element is the top of the deck. */
  readonly deck: readonly Card[];
  readonly discard: readonly Card[];
  readonly dealQueue: readonly number[];
  /** Whose hit/stay turn it is, while phase is 'playing'. */
  readonly turn: number;
  readonly stack: readonly Frame[];
  readonly flip7By: number | null;
  readonly winner: number | null;
  /** Events produced by the most recent move only. */
  readonly events: readonly GameEvent[];
}

export type DrawContext = 'deal' | 'hit' | 'flipThree';

export type GameEvent =
  | { type: 'roundStart'; round: number; dealer: number }
  | { type: 'draw'; player: number; card: Card; context: DrawContext }
  | { type: 'bust'; player: number; card: NumberCard }
  | { type: 'secondChanceGained'; player: number }
  | { type: 'secondChanceUsed'; player: number; card: NumberCard }
  | { type: 'secondChanceGiven'; from: number; to: number }
  | { type: 'secondChanceDiscarded'; player: number }
  | { type: 'setAside'; player: number; card: ActionCard }
  | { type: 'freeze'; by: number; target: number; score: number }
  | { type: 'flipThree'; by: number; target: number }
  | { type: 'stay'; player: number; score: number }
  | { type: 'flip7'; player: number }
  | { type: 'reshuffle'; count: number }
  | { type: 'roundEnd'; round: number; scores: number[] }
  | { type: 'tieBreak' }
  | { type: 'gameEnd'; winner: number };

export type Move =
  /** Carry out the next forced step: a deal, a Flip Three card, or a forced target. */
  | { type: 'auto' }
  | { type: 'hit' }
  | { type: 'stay' }
  | { type: 'target'; target: number }
  | { type: 'nextRound' };

/** What the game is waiting for. */
export type Pending =
  | { type: 'auto' }
  | { type: 'hitOrStay'; player: number; canStay: boolean }
  | { type: 'chooseTarget'; player: number; card: ActionCard; options: number[] }
  | { type: 'roundOver' }
  | { type: 'gameOver' };
