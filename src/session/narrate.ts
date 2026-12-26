/** Turns engine events and measured risk changes into text. No game logic lives here. */
import { ACTION_NAMES, cardName, type Card } from '../engine/cards';
import type { GameEvent } from '../engine/state';
import type { BustRisk } from '../probability/bust';
import { formatPercent, formatPoints } from './format';

export type Tone = 'neutral' | 'good' | 'bad' | 'special' | 'risk';

export interface Line {
  readonly text: string;
  readonly tone: Tone;
}

export interface Notice {
  readonly id: number;
  readonly text: string;
  readonly direction: 'up' | 'down' | 'same';
}

export const HUMAN = 0;

const article = (card: Card): string => {
  if (card.type === 'action') return `a ${ACTION_NAMES[card.value]} card`;
  const name = cardName(card);
  return `${/^\+?(8|11)$/.test(name) ? 'an' : 'a'} ${name}`;
};

const points = (n: number): string => `${n} ${n === 1 ? 'point' : 'points'}`;

export function describeEvent(event: GameEvent, names: readonly string[]): Line | null {
  const who = (i: number): string => (i === HUMAN ? 'You' : names[i]!);
  const whom = (i: number): string => (i === HUMAN ? 'you' : names[i]!);
  const reflexive = (by: number, to: number): string =>
    by !== to ? whom(to) : by === HUMAN ? 'yourself' : 'themself';
  const verb = (i: number, you: string, they: string): string => (i === HUMAN ? you : they);

  switch (event.type) {
    case 'roundStart':
      return {
        text: `Round ${event.round} began. ${who(event.dealer)} ${verb(event.dealer, 'deal', 'deals')}.`,
        tone: 'special',
      };
    case 'draw':
      return { text: `${who(event.player)} drew ${article(event.card)}.`, tone: 'neutral' };
    case 'bust':
      return { text: `${who(event.player)} busted on a second ${event.card.value}!`, tone: 'bad' };
    case 'secondChanceGained':
      return { text: `${who(event.player)} gained Second Chance protection.`, tone: 'good' };
    case 'secondChanceUsed':
      return {
        text: `${who(event.player)} used Second Chance to survive a duplicate ${event.card.value}.`,
        tone: 'good',
      };
    case 'secondChanceGiven':
      return {
        text: `${who(event.from)} passed a spare Second Chance to ${whom(event.to)}.`,
        tone: 'neutral',
      };
    case 'secondChanceDiscarded':
      return { text: 'Nobody could take the spare Second Chance. Discarded.', tone: 'neutral' };
    case 'setAside':
      return {
        text: `${ACTION_NAMES[event.card.value]} is set aside until all three cards are flipped.`,
        tone: 'neutral',
      };
    case 'freeze':
      return {
        text: `${who(event.by)} froze ${reflexive(event.by, event.target)}, banking ${points(event.score)}.`,
        tone: 'special',
      };
    case 'flipThree':
      return {
        text: `${who(event.by)} played Flip Three on ${reflexive(event.by, event.target)}.`,
        tone: 'special',
      };
    case 'stay':
      return { text: `${who(event.player)} stayed with ${points(event.score)}.`, tone: 'neutral' };
    case 'flip7':
      return { text: `${who(event.player)} flipped 7! +15 bonus points.`, tone: 'good' };
    case 'reshuffle':
      return { text: `The discard pile was reshuffled (${event.count} cards).`, tone: 'special' };
    case 'roundEnd':
      return { text: `Round ${event.round} is over.`, tone: 'special' };
    case 'tieBreak':
      return { text: 'Tied at the top! Play continues until someone leads.', tone: 'special' };
    case 'gameEnd':
      return {
        text: `${who(event.winner)} ${verb(event.winner, 'win', 'wins')} the game!`,
        tone: 'good',
      };
  }
}

export function describeRiskChange(before: BustRisk | null, after: BustRisk | null): Line | null {
  if (!before || !after) return null;
  const [from, to] = [formatPercent(before.probability), formatPercent(after.probability)];
  if (from === to) return null;
  const direction = after.probability > before.probability ? 'increased' : 'decreased';
  return { text: `Your bust probability ${direction} from ${from} to ${to}.`, tone: 'risk' };
}

/** The short pop-up by the risk meter. Null when nothing worth announcing happened. */
export function buildNotice(
  id: number,
  events: readonly GameEvent[],
  names: readonly string[],
  before: BustRisk | null,
  after: BustRisk | null,
): Notice | null {
  if (!before || !after) return null;
  const headline =
    events.find((e) => e.type === 'reshuffle') ??
    events.find(
      (e) =>
        (e.type === 'secondChanceGained' || e.type === 'secondChanceUsed') && e.player === HUMAN,
    ) ??
    events.find((e) => e.type === 'draw');
  if (!headline) return null;

  const delta = after.probability - before.probability;
  const changed = formatPoints(delta) !== '0.0';
  if (headline.type === 'draw' && !changed) return null;

  const lead =
    headline.type === 'reshuffle'
      ? 'The discard pile was reshuffled. Probabilities recalculated.'
      : describeEvent(headline, names)!.text;
  const change = changed
    ? ` Your bust risk ${delta > 0 ? 'increased' : 'decreased'} by ${formatPoints(delta)} percentage points.`
    : '';
  return {
    id,
    text: lead + change,
    direction: !changed ? 'same' : delta > 0 ? 'up' : 'down',
  };
}
