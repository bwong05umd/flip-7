/** Turns a snapshot into a probability, its derivation, and an honest label for what it means. */
import { DECK_SIZE, type Face } from '../engine/cards';
import { FLIP7_COUNT } from '../engine/scoring';
import { bustRisk, drawableCounts } from '../probability/bust';
import { toNumber } from '../probability/fraction';
import { buildTrace, type Observation, type Trace } from '../probability/trace';
import {
  allKnown,
  bustNumber,
  faceName,
  numbersIn,
  removeCard,
  SECOND_CHANCE,
  patchPlayer,
  toPublicView,
  uniqueCount,
  unseenCount,
  withArticle,
  type Snapshot,
} from './scenario';

export type Level = 'quick' | 'table' | 'full';
export const LEVELS: readonly Level[] = ['quick', 'table', 'full'];

/**
 * exact:       the remaining deck composition is fully known
 * conditional: some cards are unrecorded; averaged over under a stated model
 * estimate:    rests on an assumed deck state
 */
export type Certainty = 'exact' | 'conditional' | 'estimate';

export interface Analysis {
  readonly level: Level;
  readonly seat: number;
  readonly certainty: Certainty;
  readonly trace: Trace;
  /** Cards entered but not used at this level. */
  readonly ignored: number;
}

function observationsAt(s: Snapshot, level: Level, seat: number): Observation[] {
  if (level === 'quick') return [{ label: s.players[seat]!.name, faces: s.players[seat]!.faces }];
  const table = s.players.map((p) => ({ label: p.name, faces: p.faces }));
  if (level === 'table') return table;
  return [
    ...table,
    { label: 'Discard pile', faces: s.discard },
    { label: 'Earlier rounds', faces: s.previousRounds },
  ];
}

function certaintyAt(s: Snapshot, level: Level, used: number): Certainty {
  if (level === 'quick') return 'estimate';
  const usesEverything = used === allKnown(s).length;
  const countProvesIt = s.deckCount === DECK_SIZE - used;
  if (usesEverything && (s.record === 'complete' || countProvesIt)) return 'exact';
  return s.record === 'selective' ? 'estimate' : 'conditional';
}

/** Why a player has no next draw, or null if they do. */
export function ineligibleReason(s: Snapshot, seat: number): string | null {
  const p = s.players[seat]!;
  const winner = s.players.find((q) => uniqueCount(q) >= FLIP7_COUNT);
  if (winner) return `${winner.name} flipped 7, so the round is over and nobody draws again.`;
  if (p.status === 'busted') return `${p.name} busted, so there is no next draw.`;
  if (p.status === 'stayed') return `${p.name} stayed, so there is no next draw.`;
  if (p.status === 'frozen') return `${p.name} was frozen, so there is no next draw.`;
  if (unseenCount(s) < 1)
    return 'Every card is accounted for, so the deck must be reshuffled first.';
  return null;
}

export function analyze(s: Snapshot, level: Level, seat: number): Analysis | null {
  if (ineligibleReason(s, seat)) return null;
  const observations = observationsAt(s, level, seat);
  const quick = level === 'quick';
  const view = toPublicView(
    quick ? [s.players[seat]!] : s.players,
    level === 'full' ? [...s.discard, ...s.previousRounds] : [],
  );
  const risk = bustRisk(view, quick ? 0 : seat)!;
  const trace = buildTrace(risk, drawableCounts(view), observations);
  return {
    level,
    seat,
    certainty: certaintyAt(s, level, trace.seenTotal),
    trace,
    ignored: allKnown(s).length - trace.seenTotal,
  };
}

/**
 * For a finished busted hand with no recorded order: the moment before the duplicate, on the
 * stated assumption that it was the last card revealed.
 */
export function beforeBust(s: Snapshot, seat: number): Snapshot | null {
  const p = s.players[seat]!;
  const dup = p.status === 'busted' ? bustNumber(p) : null;
  if (dup === null || s.players.some((q) => uniqueCount(q) >= FLIP7_COUNT)) return null;
  const without = removeCard(s, { player: seat }, `number:${dup}`);
  // One more card is back in the deck.
  const deckCount = s.deckCount === null ? null : s.deckCount + 1;
  return { ...patchPlayer(without, seat, { status: 'active' }), deckCount };
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export function knownFacts(s: Snapshot, a: Analysis): string[] {
  const facts = ['The official deck has 94 cards.'];
  for (const { label, faces } of a.trace.observations) {
    if (faces.length > 0) facts.push(`${label}: ${faces.map(faceName).join(', ')}.`);
  }
  if (a.level === 'full' && s.reshuffled) {
    facts.push('The discard pile was reshuffled, so earlier discards can be drawn again.');
  }
  if (a.level !== 'quick' && s.deckCount !== null) {
    facts.push(`${plural(s.deckCount, 'card')} counted in the deck.`);
  }
  return facts;
}

export function assumptions(s: Snapshot, a: Analysis): string[] {
  const list = ['The deck was shuffled well: every order of the unseen cards is equally likely.'];
  if (a.level === 'quick') {
    list.push(
      'Baseline deck: all 94 cards minus this hand. Cards in other hands or discards are not subtracted, because they were not entered at this level.',
      'That does not mean those cards are still in the deck. It means nothing here says where they are.',
    );
  }
  if (a.ignored > 0) {
    list.push(
      `${plural(a.ignored, 'card')} you entered elsewhere ${a.ignored === 1 ? 'is' : 'are'} not used at this level.`,
    );
  }
  if (a.certainty === 'exact') {
    list.push(
      s.record === 'complete'
        ? 'Your record is complete: every card revealed since the last shuffle is entered.'
        : 'Your deck count is right. It equals the number of unseen cards, so none are missing.',
    );
  } else if (s.record === 'selective' && a.level !== 'quick') {
    list.push(
      'Which cards you remember may depend on the cards themselves, so averaging over the rest is not justified. This treats unseen cards as equally likely anyway.',
    );
  } else {
    list.push(
      'Unentered cards are missing at random: neither their absence nor how others played hints at their values.',
    );
  }
  return list;
}

export interface MissingInfo {
  readonly what: string;
  readonly why: string;
}

export function missingInfo(s: Snapshot, a: Analysis): MissingInfo[] {
  if (a.certainty === 'exact') return [];
  const list: MissingInfo[] = [];
  if (a.level === 'quick') {
    list.push({
      what: 'Other players’ face-up cards',
      why: 'Each one leaves the sample space. A match with this hand lowers the risk; anything else raises it.',
    });
  }
  if (a.level !== 'full') {
    list.push({
      what: 'Discards and earlier rounds',
      why: 'Used cards stay out of the deck until it is reshuffled.',
    });
  }
  if (!s.reshuffled) {
    list.push({
      what: 'Whether the deck was reshuffled',
      why: 'A reshuffle puts every discard back into the sample space.',
    });
  }
  if (s.deckCount === null) {
    list.push({
      what: 'How many cards are left in the deck',
      why: `Counting ${a.trace.outcomes} would prove nothing is missing. Counting fewer tells you exactly how many cards went unrecorded.`,
    });
  }
  return list;
}

/** How one more revealed card would move the figure. */
export function nextRevealRange({ trace }: Analysis): {
  ifMatch: number | null;
  ifOther: number | null;
} {
  const { num: k, den: n } = trace.duplicate;
  if (n < 2 || trace.protected) return { ifMatch: null, ifOther: null };
  return {
    ifMatch: k > 0 ? (k - 1) / (n - 1) : null,
    ifOther: n > k ? k / (n - 1) : null,
  };
}

const list = (values: readonly number[]): string => values.join(', ');

/** Which variables differ between two derivations, and why that moves the result. */
export function explainChange(a: Trace, b: Trace): string[] {
  const lines: string[] = [];
  const gained = b.hand.filter((v) => !a.hand.includes(v));
  const lost = a.hand.filter((v) => !b.hand.includes(v));
  if (gained.length) lines.push(`The hand H gained ${list(gained)}, so more cards can match it.`);
  if (lost.length) lines.push(`The hand H lost ${list(lost)}, so fewer cards can match it.`);
  for (const term of b.terms) {
    const before = a.terms.find((t) => t.value === term.value);
    if (before && before.remaining !== term.remaining) {
      lines.push(`Copies of ${term.value} left: ${before.remaining} → ${term.remaining}.`);
    }
  }
  if (a.duplicate.num !== b.duplicate.num) {
    lines.push(`Matching cards K (numerator): ${a.duplicate.num} → ${b.duplicate.num}.`);
  }
  if (a.outcomes !== b.outcomes) {
    lines.push(`Possible cards N (denominator): ${a.outcomes} → ${b.outcomes}.`);
  }
  if (a.protected !== b.protected) {
    lines.push(
      b.protected
        ? 'Second Chance now absorbs the first duplicate, so no single card can bust this hand.'
        : 'Without Second Chance, any duplicate is an immediate bust.',
    );
  }
  if (lines.length === 0) lines.push('Nothing in the calculation changed.');
  return lines;
}

export interface Preset {
  readonly label: string;
  /** Null when the change is impossible here. */
  readonly apply: ((s: Snapshot) => Snapshot) | null;
}

/** One-tap hypotheticals for a player, built from what is actually still possible. */
export function whatIfPresets(s: Snapshot, seat: number): Preset[] {
  const analysis = analyze(s, 'full', seat);
  if (!analysis) return [];
  const { trace } = analysis;
  const p = s.players[seat]!;
  // A rival who can hold the card, or the discard pile if there is none.
  const holder = (face: Face) => {
    const i = s.players.findIndex(
      (q, j) =>
        j !== seat && q.status === 'active' && !q.faces.includes(face) && uniqueCount(q) < 6,
    );
    return i < 0 ? ('discard' as const) : { player: i };
  };
  const reveal =
    (face: Face) =>
    (x: Snapshot): Snapshot => {
      const pile = holder(face);
      const next =
        typeof pile === 'string'
          ? { ...x, discard: [...x.discard, face] }
          : patchPlayer(x, pile.player, { faces: [...x.players[pile.player]!.faces, face] });
      return x.deckCount === null ? next : { ...next, deckCount: x.deckCount - 1 };
    };
  const match = [...trace.terms]
    .filter((t) => t.remaining > 0)
    .sort((x, y) => y.remaining - x.remaining)[0];
  const other = [...trace.remaining]
    .filter(
      ([f, n]) =>
        f.startsWith('number:') && n > 0 && !numbersIn(p.faces).some((v) => f === `number:${v}`),
    )
    .sort((x, y) => y[1] - x[1])[0]?.[0];
  const top = trace.hand.at(-1);
  const shield = trace.protected;
  const shieldLeft = (trace.remaining.get(SECOND_CHANCE) ?? 0) > 0;
  const uncounted = (x: Snapshot): Snapshot => ({ ...x, deckCount: null });
  return [
    {
      label: match ? `Someone else drew another ${match.value}` : 'Someone else drew a match',
      apply: match ? reveal(`number:${match.value}`) : null,
    },
    {
      label: other
        ? `Someone else drew ${withArticle(faceName(other))} (no match)`
        : 'Someone else drew no match',
      apply: other ? reveal(other) : null,
    },
    {
      label: top === undefined ? 'One number fewer' : `No ${top} in this hand`,
      apply:
        top === undefined
          ? null
          : (x) => uncounted(removeCard(x, { player: seat }, `number:${top}`)),
    },
    {
      label: shield ? 'No Second Chance' : 'Holding Second Chance',
      apply: shield
        ? (x) => uncounted(removeCard(x, { player: seat }, SECOND_CHANCE))
        : shieldLeft
          ? (x) =>
              uncounted(patchPlayer(x, seat, { faces: [...x.players[seat]!.faces, SECOND_CHANCE] }))
          : null,
    },
  ];
}

export function interpret({ trace }: Analysis, name: string): string {
  const p = toNumber(trace.duplicate);
  const you = name === 'You';
  if (trace.hand.length === 0) {
    return `${you ? 'You hold' : `${name} holds`} no number cards, so no single card can cause a bust.`;
  }
  const times = `about ${Math.round(p * 100)} times in 100`;
  if (trace.protected) {
    return `If this exact moment were replayed many times, the next card would be a duplicate ${times}. Second Chance would absorb it, so none of those would be an immediate bust.`;
  }
  return `If this exact moment were replayed many times, the next card would bust ${you ? 'you' : name} ${times}.`;
}

export const cardsMissing = (s: Snapshot): number | null =>
  s.deckCount === null ? null : unseenCount(s) - s.deckCount;
