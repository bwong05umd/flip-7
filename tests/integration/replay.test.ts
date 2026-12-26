import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/analysis/analyze';
import {
  fromGameEvents,
  giveOptions,
  replay,
  ReplayError,
  roundIsOver,
  snapshotOf,
  timeline,
  type ReplayEvent,
} from '../../src/analysis/replay';
import { fromPublicView, SECOND_CHANCE, validate } from '../../src/analysis/scenario';
import { toPublicView } from '../../src/engine/publicView';
import type { GameEvent } from '../../src/engine/state';
import { getPending } from '../../src/engine/game';
import { advance, canAdvance, createSession, play, type Session } from '../../src/session/session';
import { n } from '../helpers';

const draw = (player: number, v: number): ReplayEvent => ({ type: 'draw', player, face: n(v) });
const names = ['You', 'Ann', 'Bo'];

describe('entered by hand vs simulated', () => {
  it('gives identical odds after every event of whole games', () => {
    let compared = 0;
    for (let seed = 0; seed < 30; seed++) {
      let s: Session = createSession(
        { playerName: 'Me', opponents: 1 + (seed % 5), difficulty: 'normal' },
        seed,
      );
      const events: GameEvent[] = [];
      const checkpoints: { after: number; session: Session }[] = [];
      while (s.game.phase !== 'gameOver') {
        if (canAdvance(s)) s = advance(s);
        else {
          const p = getPending(s.game);
          if (p.type === 'roundOver') s = play(s, { type: 'nextRound' });
          else if (p.type === 'chooseTarget')
            s = play(s, { type: 'target', target: p.options.at(-1)! });
          else if (p.type === 'hitOrStay')
            s = play(s, { type: p.canStay && s.risk!.probability > 0.3 ? 'stay' : 'hit' });
        }
        events.push(...s.game.events);
        checkpoints.push({ after: fromGameEvents(events).length, session: s });
      }
      const states = replay(
        s.game.players.map((p) => p.name),
        fromGameEvents(events),
      );
      for (const { after, session } of checkpoints) {
        const replayed = snapshotOf(states[after]!, 'complete');
        const imported = fromPublicView(toPublicView(session.game));
        // A spare Second Chance is briefly in front of its holder until it is passed on.
        if (states[after]!.held.length === 0) expect(validate(replayed)).toEqual([]);
        for (const snapshot of [replayed, imported]) {
          const a = analyze(snapshot, 'full', 0);
          if (!session.risk || session.game.flip7By !== null) expect(a).toBeNull();
          else {
            expect(a!.certainty).toBe('exact');
            expect(a!.trace.probability).toBe(session.risk.probability);
            expect(a!.trace.bust).toEqual({
              num: session.risk.bustCards,
              den: session.risk.totalCards,
            });
            compared++;
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(3000);
  });
});

describe('historical replay', () => {
  it('reports the odds before a busting draw, not certainty after it', () => {
    const states = replay(names, [draw(0, 12), draw(1, 12), draw(0, 3), draw(0, 12)]);
    const points = timeline(states, 0, 'complete');
    expect(points[3]!.analysis!.trace.bust).toEqual({ num: 12, den: 91 });
    expect(points[4]!.analysis).toBeNull();
    expect(states[4]!.players[0]!.status).toBe('busted');
  });

  it('resolves Second Chance, Freeze and a spare Second Chance', () => {
    const sc = (player: number): ReplayEvent => ({ type: 'draw', player, face: SECOND_CHANCE });
    const states = replay(names, [
      sc(0),
      sc(0),
      { type: 'give', from: 0, face: SECOND_CHANCE, to: 1 },
      draw(0, 9),
      draw(0, 9),
      { type: 'draw', player: 2, face: 'action:freeze' },
      { type: 'give', from: 2, face: 'action:freeze', to: 1 },
    ]);
    const end = states.at(-1)!;
    expect(end.players[0]).toMatchObject({ status: 'active', faces: [n(9)] });
    expect(end.discard).toEqual([n(9), SECOND_CHANCE]);
    expect(end.players[1]).toMatchObject({
      status: 'frozen',
      faces: [SECOND_CHANCE, 'action:freeze'],
    });
    expect(giveOptions(states[2]!, 0, SECOND_CHANCE)).toEqual([1, 2]);
  });

  it('carries cards across rounds until a reshuffle', () => {
    const round: ReplayEvent[] = [
      draw(0, 12),
      draw(1, 11),
      { type: 'stay', player: 0 },
      { type: 'stay', player: 1 },
      { type: 'endRound' },
    ];
    const states = replay(['You', 'Ann'], [...round, draw(0, 12), { type: 'reshuffle' }]);
    expect(roundIsOver(states[4]!)).toBe(true);
    const at = (i: number) => analyze(snapshotOf(states[i]!, 'complete'), 'full', 0)!;
    expect(at(6).trace.bust).toEqual({ num: 10, den: 91 });
    expect(at(7).trace.bust).toEqual({ num: 11, den: 93 });
    // Most of the deck was never seen, so "complete" cannot be true after this reshuffle.
    expect(at(6).certainty).toBe('exact');
    expect(at(7).certainty).toBe('conditional');
  });

  it.each<[string, ReplayEvent[], RegExp, number]>([
    [
      'a draw after staying',
      [draw(0, 5), { type: 'stay', player: 0 }, draw(0, 6)],
      /Event 3.*out of the round/,
      2,
    ],
    ['a card that does not exist', [draw(0, 1), draw(1, 1)], /Event 2.*already accounted for/, 1],
    ['ending a live round', [draw(0, 5), { type: 'endRound' }], /still active/, 1],
    ['staying with nothing', [{ type: 'stay', player: 0 }], /needs a card/, 0],
    ['reshuffling nothing', [{ type: 'reshuffle' }], /no discards/, 0],
    [
      'playing a card nobody holds',
      [{ type: 'give', from: 0, face: 'action:freeze', to: 1 }],
      /Nobody is holding/,
      0,
    ],
  ])('rejects %s', (_, events, message, index) => {
    let error: unknown;
    try {
      replay(names, events);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ReplayError);
    expect((error as ReplayError).message).toMatch(message);
    expect((error as ReplayError).index).toBe(index);
  });
});
