import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../../src/ai/opponents';
import { getPending } from '../../src/engine/game';
import { toPublicView } from '../../src/engine/publicView';
import { formatPercent } from '../../src/session/format';
import {
  advance,
  canAdvance,
  createSession,
  HUMAN,
  play,
  type Session,
} from '../../src/session/session';
import { allCards } from '../helpers';

/** The human hits below a fixed risk, and targets the first option. */
function humanMove(s: Session): Session {
  const p = getPending(s.game);
  if (p.type === 'chooseTarget') return play(s, { type: 'target', target: p.options[0]! });
  if (p.type === 'roundOver') return play(s, { type: 'nextRound' });
  if (p.type !== 'hitOrStay') throw new Error(`Stuck on ${p.type}`);
  return play(s, { type: !p.canStay || s.risk!.probability < 0.25 ? 'hit' : 'stay' });
}

function playGame(
  seed: number,
  opponents: number,
  difficulty: Difficulty,
  check?: (s: Session, prev: Session) => void,
) {
  let s = createSession({ playerName: 'Ben', opponents, difficulty }, seed);
  for (let i = 0; s.game.phase !== 'gameOver'; i++) {
    if (i > 20_000) throw new Error('Game did not finish');
    const prev = s;
    s = canAdvance(s) ? advance(s) : humanMove(s);
    check?.(s, prev);
  }
  return s;
}

describe('complete simulated games', () => {
  it('conserves all 94 cards and keeps the risk exact in every state', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 150; seed++) {
      const difficulty = (['easy', 'normal', 'hard'] as const)[seed % 3]!;
      const end = playGame(seed, 1 + (seed % 5), difficulty, (s) => {
        const { game, risk } = s;
        for (const e of game.events) seen.add(e.type);
        expect(new Set(allCards(game).map((c) => c.id)).size).toBe(94);
        expect(allCards(game)).toHaveLength(94);
        if (!risk) return;
        // Independent oracle: count matches in the real hidden deck.
        const me = game.players[HUMAN]!;
        const held = new Set(me.numbers.map((c) => c.value));
        const shielded = me.actions.some((c) => c.value === 'secondChance');
        const bad = game.deck.filter((c) => c.type === 'number' && held.has(c.value)).length;
        expect(risk.totalCards).toBe(game.deck.length);
        expect(risk.probability).toBe(shielded ? 0 : bad / game.deck.length);
      });
      const totals = end.game.players.map((p) => p.total);
      expect(Math.max(...totals)).toBeGreaterThanOrEqual(200);
      expect(totals.filter((t) => t === Math.max(...totals))).toHaveLength(1);
      expect(totals[end.game.winner!]).toBe(Math.max(...totals));
    }
    // The run must have exercised every interesting event at least once.
    for (const type of [
      'reshuffle',
      'flip7',
      'bust',
      'freeze',
      'flipThree',
      'setAside',
      'secondChanceUsed',
      'secondChanceGiven',
      'secondChanceDiscarded',
    ]) {
      expect(seen, type).toContain(type);
    }
  });

  it('is reproducible from its seed', () => {
    expect(playGame(42, 3, 'normal').history).toEqual(playGame(42, 3, 'normal').history);
  });
});

describe('risk narration', () => {
  it('only reports changes that were really calculated', () => {
    let notices = 0;
    playGame(5, 3, 'normal', (s, prev) => {
      if (s.notice && s.notice !== prev.notice) {
        notices++;
        const points = /by ([\d.]+) percentage points/.exec(s.notice.text)?.[1];
        const delta = (s.risk!.probability - prev.risk!.probability) * 100;
        if (points) expect(points).toBe(Math.abs(delta).toFixed(1));
        expect(s.notice.direction).toBe(!points ? 'same' : delta > 0 ? 'up' : 'down');
      }
      const line = s.history.at(-1)!;
      if (line.tone === 'risk' && line !== prev.history.at(-1)) {
        expect(line.text).toContain(`to ${formatPercent(s.risk!.probability)}.`);
      }
    });
    expect(notices).toBeGreaterThan(5);
  });
});

describe('setup', () => {
  it('clamps opponents and avoids duplicate names', () => {
    const s = createSession({ playerName: ' alex ', opponents: 9, difficulty: 'easy' }, 1);
    const names = toPublicView(s.game).players.map((p) => p.name.toLowerCase());
    expect(names).toHaveLength(6);
    expect(new Set(names).size).toBe(6);
  });
});
