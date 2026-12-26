import { useCallback, useEffect, useReducer, useState } from 'react';
import { isLegal } from '../engine/game';
import type { Move } from '../engine/state';
import {
  advance,
  canAdvance,
  createSession,
  play,
  type GameConfig,
  type Session,
} from '../session/session';
import type { Speed } from './settings';

type Action =
  | { type: 'start'; config: GameConfig; seed: number }
  | { type: 'leave' }
  /** Moves name the state they were made for; anything stale is dropped. */
  | { type: 'play'; move: Move; version: number }
  | { type: 'advance'; version: number };

function reducer(session: Session | null, action: Action): Session | null {
  if (action.type === 'start') return createSession(action.config, action.seed);
  if (action.type === 'leave' || !session) return null;
  if (action.version !== session.game.version) return session;
  if (action.type === 'advance') return canAdvance(session) ? advance(session) : session;
  if (canAdvance(session) || !isLegal(session.game, action.move)) return session;
  return play(session, action.move);
}

const STEP_MS: Record<Speed, { deal: number; turn: number }> = {
  normal: { deal: 550, turn: 1150 },
  fast: { deal: 260, turn: 480 },
};
/** Ignore input briefly after each move so a double press cannot draw two cards. */
const INPUT_GUARD_MS = 300;

/** ?seed=123 replays the same shuffle; otherwise every game is random. */
function newSeed(): number {
  const fixed = new URLSearchParams(location.search).get('seed');
  if (fixed !== null && /^\d+$/.test(fixed)) return Number(fixed);
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

export function useGame(speed: Speed, paused: boolean) {
  const [session, dispatch] = useReducer(reducer, null);
  const [readyFor, setReadyFor] = useState<unknown>(null);
  const game = session?.game ?? null;

  useEffect(() => {
    if (!session || paused || !canAdvance(session)) return;
    const { deal, turn } = STEP_MS[speed];
    const { version, phase, stack } = session.game;
    const timer = setTimeout(
      () => dispatch({ type: 'advance', version }),
      phase === 'dealing' && stack.length === 0 ? deal : turn,
    );
    return () => clearTimeout(timer);
  }, [session, paused, speed]);

  useEffect(() => {
    const timer = setTimeout(() => setReadyFor(game), INPUT_GUARD_MS);
    return () => clearTimeout(timer);
  }, [game]);

  const start = useCallback(
    (config: GameConfig) => dispatch({ type: 'start', config, seed: newSeed() }),
    [],
  );
  const leave = useCallback(() => dispatch({ type: 'leave' }), []);
  const version = game?.version ?? -1;
  const move = useCallback((m: Move) => dispatch({ type: 'play', move: m, version }), [version]);

  return { session, start, leave, move, inputReady: game !== null && readyFor === game };
}
