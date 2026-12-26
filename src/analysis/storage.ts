/** Saved scenarios: a versioned JSON document in localStorage, also used for export and import. */
import type { Face } from '../engine/cards';
import { showFraction, simplify } from '../probability/fraction';
import { analyze, LEVELS, type Certainty, type Level } from './analyze';
import { replay, ReplayError, snapshotOf, type ReplayEvent } from './replay';
import { ALL_FACES, MAX_PLAYERS, validate, type Snapshot } from './scenario';

export interface Scenario {
  readonly id: string;
  readonly title: string;
  /** ISO date (yyyy-mm-dd) or empty. */
  readonly date: string;
  readonly notes: string;
  /** Hypothetical scenarios come from What-if and never overwrite a recorded one. */
  readonly kind: 'recorded' | 'hypothetical';
  readonly level: Level;
  readonly snapshot: Snapshot;
  /** Null when only a snapshot is known. */
  readonly events: readonly ReplayEvent[] | null;
}

export interface SavedResult {
  readonly player: string;
  readonly fraction: string;
  readonly probability: number;
  readonly certainty: Certainty;
}

interface Document {
  readonly format: 'flip7-probability-lab';
  readonly version: 1;
  readonly scenarios: readonly (Scenario & { readonly results: readonly SavedResult[] })[];
}

const KEY = 'flip7-risk-lab:scenarios';

export const currentSnapshot = (s: Scenario): Snapshot =>
  s.events
    ? snapshotOf(
        replay(
          s.snapshot.players.map((p) => p.name),
          s.events,
        ).at(-1)!,
        s.snapshot.record,
      )
    : s.snapshot;

/** Stored for readers of the export. Loading always recalculates. */
export function results(s: Scenario): SavedResult[] {
  const snapshot = currentSnapshot(s);
  return snapshot.players.flatMap((p, seat) => {
    const a = analyze(snapshot, s.level, seat);
    if (!a) return [];
    return [
      {
        player: p.name,
        fraction: showFraction(simplify(a.trace.bust)),
        probability: a.trace.probability,
        certainty: a.certainty,
      },
    ];
  });
}

export function toJson(scenarios: readonly Scenario[]): string {
  const doc: Document = {
    format: 'flip7-probability-lab',
    version: 1,
    scenarios: scenarios.map((s) => ({ ...s, results: results(s) })),
  };
  return JSON.stringify(doc, null, 2);
}

class FormatError extends Error {}

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new FormatError(message);
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const isFace = (v: unknown): v is Face => ALL_FACES.includes(v as Face);

function readFaces(v: unknown): Face[] {
  check(Array.isArray(v) && v.every(isFace), 'contains an unknown card');
  return v;
}

function readSnapshot(v: unknown): Snapshot {
  check(isObject(v) && Array.isArray(v.players), 'has no players');
  check(v.players.length >= 1 && v.players.length <= MAX_PLAYERS, 'has too many players');
  const players = v.players.map((p: unknown, i: number) => {
    check(isObject(p), 'has an unreadable player');
    const status = (['active', 'stayed', 'frozen', 'busted'] as const).find((x) => x === p.status);
    check(status !== undefined, 'has a player with an unknown status');
    return { name: text(p.name, 16) || `Player ${i + 1}`, status, faces: readFaces(p.faces) };
  });
  const record = (['complete', 'random', 'selective'] as const).find((x) => x === v.record);
  check(record !== undefined, 'does not say how complete it is');
  return {
    players,
    discard: readFaces(v.discard),
    previousRounds: readFaces(v.previousRounds),
    reshuffled: v.reshuffled === true,
    record,
    deckCount: typeof v.deckCount === 'number' ? v.deckCount : null,
  };
}

function readEvent(v: unknown): ReplayEvent {
  check(isObject(v), 'has an unreadable event');
  const seat = (n: unknown): number => {
    check(Number.isInteger(n), 'has an event without a player');
    return n as number;
  };
  switch (v.type) {
    case 'draw':
      check(isFace(v.face), 'contains an unknown card');
      return { type: 'draw', player: seat(v.player), face: v.face };
    case 'give':
      check(isFace(v.face), 'contains an unknown card');
      return {
        type: 'give',
        from: seat(v.from),
        face: v.face,
        to: v.to === null ? null : seat(v.to),
      };
    case 'stay':
      return { type: 'stay', player: seat(v.player) };
    case 'endRound':
    case 'reshuffle':
      return { type: v.type };
    default:
      throw new FormatError('has an unknown event');
  }
}

function readScenario(v: unknown): Scenario {
  check(isObject(v), 'is unreadable');
  const scenario: Scenario = {
    id: text(v.id, 64) || crypto.randomUUID(),
    title: text(v.title, 80) || 'Untitled',
    date: /^\d{4}-\d{2}-\d{2}$/.test(text(v.date, 10)) ? text(v.date, 10) : '',
    notes: text(v.notes, 2000),
    kind: v.kind === 'hypothetical' ? 'hypothetical' : 'recorded',
    level: LEVELS.find((l) => l === v.level) ?? 'full',
    snapshot: readSnapshot(v.snapshot),
    events: Array.isArray(v.events) ? v.events.map(readEvent) : null,
  };
  if (!scenario.events) {
    const [error] = validate(scenario.snapshot);
    check(!error, `is impossible: ${error}`);
  }
  // Replays the history, which rejects impossible events.
  currentSnapshot(scenario);
  return scenario;
}

export type ParseResult =
  | { readonly ok: true; readonly scenarios: Scenario[] }
  | { readonly ok: false; readonly error: string };

export function fromJson(json: string): ParseResult {
  try {
    const doc: unknown = JSON.parse(json);
    check(
      isObject(doc) &&
        doc.format === 'flip7-probability-lab' &&
        doc.version === 1 &&
        Array.isArray(doc.scenarios),
      'was not exported from this app',
    );
    return { ok: true, scenarios: doc.scenarios.map(readScenario) };
  } catch (e) {
    if (e instanceof SyntaxError) return { ok: false, error: 'That file is not valid JSON.' };
    if (e instanceof FormatError || e instanceof ReplayError) {
      return {
        ok: false,
        error: `That file cannot be used: it ${e instanceof FormatError ? e.message : `has an impossible event. ${e.message}`}.`,
      };
    }
    throw e;
  }
}

export function loadScenarios(storage: Pick<Storage, 'getItem'>): Scenario[] {
  const json = storage.getItem(KEY);
  if (!json) return [];
  const parsed = fromJson(json);
  return parsed.ok ? parsed.scenarios : [];
}

export function storeScenarios(
  storage: Pick<Storage, 'setItem'>,
  scenarios: readonly Scenario[],
): void {
  storage.setItem(KEY, toJson(scenarios));
}
