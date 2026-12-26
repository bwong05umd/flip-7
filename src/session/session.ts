/** Ties the engine, the opponents and the risk read-out together. Pure and UI-free. */
import {
  chooseTarget,
  decideHitOrStay,
  type Difficulty,
  type Opponent,
  type PersonalityId,
} from '../ai/opponents';
import { applyMove, createGame, getPending } from '../engine/game';
import { toPublicView } from '../engine/publicView';
import { nextRandom, shuffle } from '../engine/rng';
import type { GameEvent, GameState, Move } from '../engine/state';
import { bustRisk, type BustRisk } from '../probability/bust';
import {
  buildNotice,
  describeEvent,
  describeRiskChange,
  HUMAN,
  type Line,
  type Notice,
} from './narrate';

export { HUMAN };

export interface GameConfig {
  readonly playerName: string;
  readonly opponents: number;
  readonly difficulty: Difficulty;
}

export interface HistoryEntry extends Line {
  readonly id: number;
  readonly round: number;
}

export interface Session {
  readonly config: GameConfig;
  readonly game: GameState;
  /** Indexed by seat; null for the human. */
  readonly opponents: readonly (Opponent | null)[];
  /** Separate from the deck's generator, so decisions cannot correlate with the shuffle. */
  readonly aiRng: number;
  readonly risk: BustRisk | null;
  readonly notice: Notice | null;
  /** Oldest first. */
  readonly history: readonly HistoryEntry[];
  /** Every public event so far, for replaying the game in the Analyzer. */
  readonly events: readonly GameEvent[];
}

export const MAX_OPPONENTS = 5;
const NAMES = ['Alex', 'Sam', 'Jordan', 'Casey', 'Riley'];
const PERSONALITY_ORDER: PersonalityId[] = ['balanced', 'gambler', 'conservative', 'wildcard'];
const HISTORY_LIMIT = 500;

export function createSession(config: GameConfig, seed: number): Session {
  const count = Math.min(MAX_OPPONENTS, Math.max(1, Math.trunc(config.opponents)));
  const [personalities, aiRng] = shuffle(PERSONALITY_ORDER, seed ^ 0x5eed);
  const opponents = Array.from({ length: count }, (_, i): Opponent => ({
    personality: personalities[i % personalities.length]!,
    difficulty: config.difficulty,
  }));
  // Keep names distinct if the human shares one with an opponent.
  const playerName = config.playerName.trim() || 'Player';
  const rivals = [...NAMES, 'Morgan']
    .filter((n) => n.toLowerCase() !== playerName.toLowerCase())
    .slice(0, count);
  const game = createGame([playerName, ...rivals], seed);
  return record(
    {
      config,
      game,
      opponents: [null, ...opponents],
      aiRng,
      risk: null,
      notice: null,
      history: [],
      events: [],
    },
    game,
  );
}

function record(session: Session, game: GameState): Session {
  const names = game.players.map((p) => p.name);
  const before = session.risk;
  const risk = bustRisk(toPublicView(game), HUMAN);
  const lines = [
    ...game.events.map((e) => describeEvent(e, names)),
    describeRiskChange(before, risk),
  ].filter((line) => line !== null);
  const firstId = (session.history.at(-1)?.id ?? 0) + 1;
  const entries = lines.map((line, i) => ({ ...line, id: firstId + i, round: game.round }));
  return {
    ...session,
    game,
    risk,
    notice: buildNotice(game.version, game.events, names, before, risk) ?? session.notice,
    events: [...session.events, ...game.events],
    history: [...session.history, ...entries].slice(-HISTORY_LIMIT),
  };
}

export const play = (session: Session, move: Move): Session =>
  record(session, applyMove(session.game, move));

/** True when the next step needs no human input. */
export function canAdvance(session: Session): boolean {
  const pending = getPending(session.game);
  if (pending.type === 'auto') return true;
  return 'player' in pending && pending.player !== HUMAN;
}

/** Performs one forced step or one opponent decision. */
export function advance(session: Session): Session {
  const pending = getPending(session.game);
  if (pending.type === 'auto') return play(session, { type: 'auto' });
  if (!('player' in pending) || pending.player === HUMAN) return session;

  const opponent = session.opponents[pending.player]!;
  const view = toPublicView(session.game);
  let aiRng = session.aiRng;
  const random = (): number => {
    const [value, next] = nextRandom(aiRng);
    aiRng = next;
    return value;
  };
  const move: Move =
    pending.type === 'hitOrStay'
      ? { type: decideHitOrStay(view, pending.player, opponent, random) }
      : {
          type: 'target',
          target: chooseTarget(
            view,
            pending.player,
            pending.card.value,
            pending.options,
            opponent,
            random,
          ),
        };
  return play({ ...session, aiRng }, move);
}
