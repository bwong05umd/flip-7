/** A hand-entered table: what is on it, what is discarded, and how complete the record is. */
import {
  ACTION_KINDS,
  ACTION_NAMES,
  copiesOfNumber,
  COPIES_PER_ACTION,
  COPIES_PER_MODIFIER,
  DECK_SIZE,
  MODIFIER_VALUES,
  NUMBER_VALUES,
  type ActionCard,
  type Card,
  type Face,
  type ModifierCard,
  type NumberCard,
  type NumberValue,
} from '../engine/cards';
import type { PublicView } from '../engine/publicView';
import { FLIP7_COUNT } from '../engine/scoring';
import type { PlayerStatus } from '../engine/state';

export interface SnapPlayer {
  readonly name: string;
  readonly status: PlayerStatus;
  readonly faces: readonly Face[];
}

/**
 * complete:  every card revealed since the last shuffle is entered
 * random:    some may be missing, in no particular pattern
 * selective: some may be missing, and which ones depended on the cards themselves
 */
export type RecordQuality = 'complete' | 'random' | 'selective';

export interface Snapshot {
  /** Seat 0 is the user. */
  readonly players: readonly SnapPlayer[];
  /** Used Second Chances and the duplicates they absorbed, this round. */
  readonly discard: readonly Face[];
  /** Cards from earlier rounds since the last shuffle. */
  readonly previousRounds: readonly Face[];
  readonly reshuffled: boolean;
  readonly record: RecordQuality;
  /** Cards physically left in the deck, if somebody counted. */
  readonly deckCount: number | null;
}

export type Pile = { readonly player: number } | 'discard' | 'previousRounds';

export const MAX_PLAYERS = 8;
export const SECOND_CHANCE: Face = 'action:secondChance';
export const ALL_FACES: readonly Face[] = [
  ...NUMBER_VALUES.map((v): Face => `number:${v}`),
  ...MODIFIER_VALUES.map((v): Face => `modifier:${v}`),
  ...ACTION_KINDS.map((v): Face => `action:${v}`),
];

export function copiesOf(face: Face): number {
  if (face.startsWith('number:')) return copiesOfNumber(numberOf(face)!);
  return face.startsWith('modifier:') ? COPIES_PER_MODIFIER : COPIES_PER_ACTION;
}

export const numberOf = (face: Face): NumberValue | null =>
  face.startsWith('number:') ? (Number(face.slice(7)) as NumberValue) : null;

export function faceName(face: Face): string {
  const value = face.slice(face.indexOf(':') + 1);
  if (face.startsWith('action:')) return ACTION_NAMES[value as keyof typeof ACTION_NAMES];
  return value === 'x2' ? '×2' : value;
}

/** "a 7", "an 8", "an 11". */
export const withArticle = (name: number | string): string =>
  `${/^(8|11)$/.test(String(name)) ? 'an' : 'a'} ${name}`;

/** A card object for a face, for display or for feeding the engine's types. */
export function cardOf(face: Face, copy = 0): Card {
  const [type, value] = face.split(':') as [Card['type'], string];
  return {
    id: `${face}#${copy}`,
    type,
    value: type === 'number' ? Number(value) : value,
  } as Card;
}

export const numbersIn = (faces: readonly Face[]): NumberValue[] =>
  faces.flatMap((f) => numberOf(f) ?? []);

const count = (faces: readonly Face[], face: Face): number =>
  faces.reduce((n, f) => n + (f === face ? 1 : 0), 0);

export const hasShield = (p: SnapPlayer): boolean => p.faces.includes(SECOND_CHANCE);
export const uniqueCount = (p: SnapPlayer): number => new Set(numbersIn(p.faces)).size;

/** The number a busted player drew twice, if entered. */
export const bustNumber = (p: SnapPlayer): NumberValue | null =>
  numbersIn(p.faces).find((v, i, all) => all.indexOf(v) !== i) ?? null;

export const allKnown = (s: Snapshot): Face[] => [
  ...s.players.flatMap((p) => p.faces),
  ...s.discard,
  ...s.previousRounds,
];

export const unseenCount = (s: Snapshot): number => DECK_SIZE - allKnown(s).length;

export function remainingOf(s: Snapshot, face: Face): number {
  return copiesOf(face) - count(allKnown(s), face);
}

export function emptySnapshot(players: number): Snapshot {
  return {
    players: Array.from({ length: players }, (_, i) => newPlayer(i)),
    discard: [],
    previousRounds: [],
    reshuffled: false,
    record: 'random',
    deckCount: null,
  };
}

const newPlayer = (seat: number): SnapPlayer => ({
  name: seat === 0 ? 'You' : `Player ${seat + 1}`,
  status: 'active',
  faces: [],
});

/** Rule violations and impossible decks. An empty list means the situation could really occur. */
export function validate(s: Snapshot): string[] {
  const errors: string[] = [];
  if (s.players.length < 1 || s.players.length > MAX_PLAYERS) {
    errors.push(`Use 1 to ${MAX_PLAYERS} players.`);
  }
  const known = allKnown(s);
  for (const face of ALL_FACES) {
    const used = count(known, face);
    const max = copiesOf(face);
    if (used > max) {
      errors.push(
        `The deck has only ${max} ${faceName(face)} ${max === 1 ? 'card' : 'cards'}; ${used} entered.`,
      );
    }
  }
  for (const p of s.players) {
    const numbers = numbersIn(p.faces);
    const extra = numbers.length - new Set(numbers).size;
    if (p.status === 'busted') {
      if (extra > 1) errors.push(`${p.name} can bust on only one duplicate.`);
      if (new Set(numbers).size >= FLIP7_COUNT) {
        errors.push(`${p.name} reached seven numbers, which ends the round before any bust.`);
      }
      if (hasShield(p)) {
        errors.push(`${p.name} cannot have busted while holding Second Chance.`);
      }
    } else if (extra > 0) {
      errors.push(`${p.name} has a duplicate number, so they must be marked as busted.`);
    }
    if (numbers.length > FLIP7_COUNT) {
      errors.push(`${p.name} has more than seven number cards.`);
    }
    if (count(p.faces, SECOND_CHANCE) > 1) {
      errors.push(`${p.name} can hold only one Second Chance.`);
    }
    if (p.status === 'stayed' && p.faces.length === 0) {
      errors.push(`${p.name} needs at least one card to stay.`);
    }
  }
  if (s.players.filter((p) => uniqueCount(p) >= FLIP7_COUNT).length > 1) {
    errors.push('Only one player can flip 7 in a round.');
  }
  if (s.deckCount !== null) {
    const unseen = unseenCount(s);
    if (!Number.isInteger(s.deckCount) || s.deckCount < 1) {
      errors.push(
        'The deck count must be a whole number of at least 1. If the deck ran out, record the reshuffle.',
      );
    } else if (s.deckCount > unseen) {
      errors.push(
        `Only ${unseen} cards are unaccounted for, so the deck cannot hold ${s.deckCount}.`,
      );
    } else if (s.record === 'complete' && s.deckCount < unseen) {
      errors.push(
        `A complete record leaves ${unseen} cards in the deck, but you counted ${s.deckCount}. ${unseen - s.deckCount} cards are missing from the record.`,
      );
    }
  }
  if (unseenCount(s) < 1) errors.push('Every card is accounted for. Record the reshuffle.');
  return errors;
}

/** Possible, but something looks unrecorded. */
export function cautions(s: Snapshot): string[] {
  return s.players.flatMap((p) => {
    if (p.status === 'busted' && bustNumber(p) === null) {
      return [`${p.name} busted. Add the duplicate to count it.`];
    }
    if (p.status === 'frozen' && !p.faces.includes('action:freeze')) {
      return [`${p.name} is frozen. Add the Freeze card in front of them to count it.`];
    }
    return [];
  });
}

const facesOf = (s: Snapshot, pile: Pile): readonly Face[] =>
  typeof pile === 'string' ? s[pile] : s.players[pile.player]!.faces;

function withFaces(s: Snapshot, pile: Pile, faces: readonly Face[]): Snapshot {
  if (typeof pile === 'string') return { ...s, [pile]: faces };
  return patchPlayer(s, pile.player, { faces });
}

export const patchPlayer = (s: Snapshot, seat: number, changes: Partial<SnapPlayer>): Snapshot => ({
  ...s,
  players: s.players.map((p, i) => (i === seat ? { ...p, ...changes } : p)),
});

export const addCard = (s: Snapshot, pile: Pile, face: Face): Snapshot =>
  withFaces(s, pile, [...facesOf(s, pile), face]);

export function removeCard(s: Snapshot, pile: Pile, face: Face): Snapshot {
  const faces = facesOf(s, pile);
  const i = faces.lastIndexOf(face);
  return i < 0 ? s : withFaces(s, pile, [...faces.slice(0, i), ...faces.slice(i + 1)]);
}

export const setCards = withFaces;

export function setStatus(s: Snapshot, seat: number, status: PlayerStatus): Snapshot {
  const p = s.players[seat]!;
  // Leaving "busted" drops the duplicate, which only a busted hand can contain.
  const dup = bustNumber(p);
  const base =
    status !== 'busted' && dup !== null ? removeCard(s, { player: seat }, `number:${dup}`) : s;
  return patchPlayer(base, seat, { status });
}

export function setPlayerCount(s: Snapshot, total: number): Snapshot {
  const players = Array.from({ length: total }, (_, i) => s.players[i] ?? newPlayer(i));
  return { ...s, players };
}

/** The discards become part of the deck again. Cards on the table stay where they are. */
export const reshuffle = (s: Snapshot): Snapshot => ({
  ...s,
  discard: [],
  previousRounds: [],
  reshuffled: true,
  deckCount: null,
});

/** The engine's own input type, with everything not entered treated as unseen. */
export function toPublicView(players: readonly SnapPlayer[], discard: readonly Face[]): PublicView {
  const used = new Map<Face, number>();
  const make = (face: Face): Card => {
    const copy = used.get(face) ?? 0;
    used.set(face, copy + 1);
    return cardOf(face, copy);
  };
  const view = players.map((p) => {
    const cards = p.faces.map(make);
    return {
      name: p.name,
      status: p.status,
      numbers: cards.filter((c): c is NumberCard => c.type === 'number'),
      modifiers: cards.filter((c): c is ModifierCard => c.type === 'modifier'),
      actions: cards.filter((c): c is ActionCard => c.type === 'action'),
      total: 0,
    };
  });
  const pile = discard.map(make);
  const known = players.reduce((n, p) => n + p.faces.length, 0) + pile.length;
  return { players: view, discard: pile, deckCount: DECK_SIZE - known };
}

/** Imports a simulated game. Its record is complete by construction. */
export function fromPublicView(view: PublicView, reshuffled = false): Snapshot {
  const face = (c: Card): Face => `${c.type}:${c.value}` as Face;
  return {
    players: view.players.map((p) => ({
      name: p.name,
      status: p.status,
      faces: [...p.numbers, ...p.modifiers, ...p.actions].map(face),
    })),
    discard: [],
    previousRounds: view.discard.map(face),
    reshuffled,
    record: 'complete',
    deckCount: null,
  };
}
