/**
 * Rebuilds the public state of a real game from what people saw, one event at a time.
 *
 * The engine in engine/game.ts deals from a deck it knows. Here the user is the dealer, so
 * events are observations. Turn order is not enforced, because a remembered game may skip turns.
 */
import { DECK_SIZE, faceOf, type Face } from '../engine/cards';
import { FLIP7_COUNT } from '../engine/scoring';
import type { GameEvent } from '../engine/state';
import { analyze, type Analysis } from './analyze';
import {
  copiesOf,
  faceName,
  hasShield,
  numberOf,
  numbersIn,
  SECOND_CHANCE,
  uniqueCount,
  type RecordQuality,
  type SnapPlayer,
  type Snapshot,
} from './scenario';

export type ReplayEvent =
  | { readonly type: 'draw'; readonly player: number; readonly face: Face }
  /** Plays a held action card. A null target discards a Second Chance nobody can take. */
  | {
      readonly type: 'give';
      readonly from: number;
      readonly face: Face;
      readonly to: number | null;
    }
  | { readonly type: 'stay'; readonly player: number }
  | { readonly type: 'endRound' }
  | { readonly type: 'reshuffle' };

export interface ReplayState {
  readonly players: readonly SnapPlayer[];
  readonly discard: readonly Face[];
  readonly previousRounds: readonly Face[];
  /** Action cards drawn but not yet played on anyone. */
  readonly held: readonly { readonly player: number; readonly face: Face }[];
  readonly round: number;
  readonly reshuffled: boolean;
  /** Unseen cards at the last reshuffle. Above zero means the record had gaps. */
  readonly gap: number;
}

export class ReplayError extends Error {
  constructor(
    message: string,
    readonly index = -1,
  ) {
    super(message);
  }
}

const start = (names: readonly string[]): ReplayState => ({
  players: names.map((name) => ({ name, status: 'active', faces: [] })),
  discard: [],
  previousRounds: [],
  held: [],
  round: 1,
  reshuffled: false,
  gap: 0,
});

const known = (s: ReplayState): Face[] => [
  ...s.players.flatMap((p) => p.faces),
  ...s.discard,
  ...s.previousRounds,
];

const patch = (s: ReplayState, seat: number, changes: Partial<SnapPlayer>): ReplayState => ({
  ...s,
  players: s.players.map((p, i) => (i === seat ? { ...p, ...changes } : p)),
});

const without = (faces: readonly Face[], face: Face): Face[] => {
  const i = faces.lastIndexOf(face);
  return faces.filter((_, j) => j !== i);
};

export const roundIsOver = (s: ReplayState): boolean =>
  s.players.every((p) => p.status !== 'active') ||
  s.players.some((p) => uniqueCount(p) >= FLIP7_COUNT);

/** Who a held card may go to. */
export function giveOptions(s: ReplayState, from: number, face: Face): number[] {
  return s.players.flatMap((p, i) => {
    if (p.status !== 'active') return [];
    return face === SECOND_CHANCE && (i === from || hasShield(p)) ? [] : [i];
  });
}

export function applyEvent(s: ReplayState, event: ReplayEvent): ReplayState {
  switch (event.type) {
    case 'draw':
      return draw(s, event.player, event.face);
    case 'give':
      return give(s, event.from, event.face, event.to);
    case 'stay': {
      const p = s.players[event.player];
      if (p?.status !== 'active')
        throw new ReplayError(`${p?.name ?? 'That player'} is already out.`);
      if (roundIsOver(s)) throw new ReplayError('The round is already over.');
      if (p.faces.length === 0) throw new ReplayError(`${p.name} needs a card before staying.`);
      return patch(s, event.player, { status: 'stayed' });
    }
    case 'endRound': {
      if (!roundIsOver(s)) {
        const active = s.players.filter((p) => p.status === 'active').map((p) => p.name);
        throw new ReplayError(`The round is not over: ${active.join(', ')} still active.`);
      }
      return {
        ...s,
        players: s.players.map((p) => ({ ...p, status: 'active', faces: [] })),
        discard: [],
        previousRounds: [...s.previousRounds, ...s.discard, ...s.players.flatMap((p) => p.faces)],
        held: [],
        round: s.round + 1,
      };
    }
    case 'reshuffle':
      if (s.discard.length + s.previousRounds.length === 0) {
        throw new ReplayError('There are no discards to reshuffle.');
      }
      return {
        ...s,
        discard: [],
        previousRounds: [],
        reshuffled: true,
        gap: DECK_SIZE - known(s).length,
      };
  }
}

function draw(s: ReplayState, seat: number, face: Face): ReplayState {
  const p = s.players[seat];
  if (!p) throw new ReplayError('That player does not exist.');
  if (roundIsOver(s)) throw new ReplayError('The round is over. Record the next round first.');
  if (p.status !== 'active')
    throw new ReplayError(`${p.name} is out of the round and cannot draw.`);
  const seen = known(s);
  if (seen.length >= DECK_SIZE) throw new ReplayError('The deck is empty. Record the reshuffle.');
  if (seen.filter((f) => f === face).length >= copiesOf(face)) {
    throw new ReplayError(`Every ${faceName(face)} is already accounted for.`);
  }

  const value = numberOf(face);
  if (value !== null && numbersIn(p.faces).includes(value)) {
    if (hasShield(p)) {
      return {
        ...patch(s, seat, { faces: without(p.faces, SECOND_CHANCE) }),
        discard: [...s.discard, face, SECOND_CHANCE],
      };
    }
    // Cards set aside by a player who busts are never played.
    return {
      ...patch(s, seat, { faces: [...p.faces, face], status: 'busted' }),
      held: s.held.filter((h) => h.player !== seat),
    };
  }
  const next = patch(s, seat, { faces: [...p.faces, face] });
  const mustPlay = face === SECOND_CHANCE ? hasShield(p) : face.startsWith('action:');
  return mustPlay ? { ...next, held: [...s.held, { player: seat, face }] } : next;
}

function give(s: ReplayState, from: number, face: Face, to: number | null): ReplayState {
  const i = s.held.findIndex((h) => h.player === from && h.face === face);
  if (i < 0) throw new ReplayError(`Nobody is holding that ${faceName(face)}.`);
  const options = giveOptions(s, from, face);
  const giver = s.players[from]!;
  const held = s.held.filter((_, j) => j !== i);
  if (to === null) {
    if (face !== SECOND_CHANCE || options.length > 0) {
      throw new ReplayError(`Someone can take the ${faceName(face)}, so it must be played.`);
    }
    return {
      ...patch(s, from, { faces: without(giver.faces, face) }),
      discard: [...s.discard, face],
      held,
    };
  }
  if (!options.includes(to)) {
    throw new ReplayError(
      `${s.players[to]?.name ?? 'That player'} cannot receive ${faceName(face)}.`,
    );
  }
  const taken = patch(s, from, { faces: without(giver.faces, face) });
  const target = taken.players[to]!;
  return {
    ...patch(taken, to, {
      faces: [...target.faces, face],
      status: face === 'action:freeze' ? 'frozen' : target.status,
    }),
    held,
  };
}

/** The state before any event, then after each one. Throws a ReplayError naming the culprit. */
export function replay(names: readonly string[], events: readonly ReplayEvent[]): ReplayState[] {
  const states = [start(names)];
  events.forEach((event, i) => {
    try {
      states.push(applyEvent(states[i]!, event));
    } catch (e) {
      if (!(e instanceof ReplayError)) throw e;
      throw new ReplayError(`Event ${i + 1} (${describe(event, names)}): ${e.message}`, i);
    }
  });
  return states;
}

export function describe(event: ReplayEvent, names: readonly string[]): string {
  const name = (i: number): string => names[i] ?? '?';
  switch (event.type) {
    case 'draw':
      return `${name(event.player)} drew ${faceName(event.face)}`;
    case 'give':
      return event.to === null
        ? `${name(event.from)} discarded a spare ${faceName(event.face)}`
        : `${name(event.from)} played ${faceName(event.face)} on ${event.to === event.from ? 'themself' : name(event.to)}`;
    case 'stay':
      return `${name(event.player)} stayed`;
    case 'endRound':
      return 'Next round began';
    case 'reshuffle':
      return 'Discards reshuffled';
  }
}

/** What the event turned out to do, given the state it happened in. */
export function outcome(
  before: ReplayState,
  after: ReplayState,
  event: ReplayEvent,
): string | null {
  if (event.type !== 'draw') return null;
  const p = after.players[event.player]!;
  if (p.status === 'busted') return 'Bust';
  if (uniqueCount(p) >= FLIP7_COUNT) return 'Flip 7';
  if (after.discard.length > before.discard.length) return 'Second Chance used';
  return null;
}

/** A gap at a reshuffle contradicts a "complete" claim, so that claim is not carried over. */
export function snapshotOf(state: ReplayState, record: RecordQuality): Snapshot {
  return {
    players: state.players,
    discard: state.discard,
    previousRounds: state.previousRounds,
    reshuffled: state.reshuffled,
    record: record === 'complete' && state.gap > 0 ? 'random' : record,
    deckCount: null,
  };
}

export interface TimelinePoint {
  /** 0 is the start; i is the state after event i. */
  readonly index: number;
  readonly analysis: Analysis | null;
}

export const timeline = (
  states: readonly ReplayState[],
  seat: number,
  record: RecordQuality,
): TimelinePoint[] =>
  states.map((state, index) => ({
    index,
    analysis: analyze(snapshotOf(state, record), 'full', seat),
  }));

/** Converts a simulated game's public events, so it can be replayed like a remembered one. */
export function fromGameEvents(events: readonly GameEvent[]): ReplayEvent[] {
  return events.flatMap((e): ReplayEvent[] => {
    switch (e.type) {
      case 'draw':
        return [{ type: 'draw', player: e.player, face: faceOf(e.card) }];
      case 'freeze':
        return [{ type: 'give', from: e.by, face: 'action:freeze', to: e.target }];
      case 'flipThree':
        return [{ type: 'give', from: e.by, face: 'action:flipThree', to: e.target }];
      case 'secondChanceGiven':
        return [{ type: 'give', from: e.from, face: SECOND_CHANCE, to: e.to }];
      case 'secondChanceDiscarded':
        return [{ type: 'give', from: e.player, face: SECOND_CHANCE, to: null }];
      case 'stay':
        return [{ type: 'stay', player: e.player }];
      case 'reshuffle':
        return [{ type: 'reshuffle' }];
      case 'roundStart':
        return e.round > 1 ? [{ type: 'endRound' }] : [];
      default:
        return [];
    }
  });
}
