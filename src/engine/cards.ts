/** Deck definition: Flip 7 Ruleset Edition 3.1 (94 cards). See docs/game-rules.md. */

export type NumberValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type ModifierValue = '+2' | '+4' | '+6' | '+8' | '+10' | 'x2';
export type ActionKind = 'freeze' | 'flipThree' | 'secondChance';

export type Card =
  | { readonly id: string; readonly type: 'number'; readonly value: NumberValue }
  | { readonly id: string; readonly type: 'modifier'; readonly value: ModifierValue }
  | { readonly id: string; readonly type: 'action'; readonly value: ActionKind };

export type NumberCard = Extract<Card, { type: 'number' }>;
export type ModifierCard = Extract<Card, { type: 'modifier' }>;
export type ActionCard = Extract<Card, { type: 'action' }>;
/** Identity of a card for counting purposes: every 12 is the same "face". */
export type Face = `number:${NumberValue}` | `modifier:${ModifierValue}` | `action:${ActionKind}`;

export const NUMBER_VALUES: readonly NumberValue[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const MODIFIER_VALUES: readonly ModifierValue[] = ['+2', '+4', '+6', '+8', '+10', 'x2'];
export const ACTION_KINDS: readonly ActionKind[] = ['freeze', 'flipThree', 'secondChance'];

/** N copies of each number N, except that there is a single 0. */
export const copiesOfNumber = (value: NumberValue): number => (value === 0 ? 1 : value);
export const COPIES_PER_MODIFIER = 1;
export const COPIES_PER_ACTION = 3;

export const faceOf = (card: Card): Face => `${card.type}:${card.value}` as Face;

export function createDeck(): Card[] {
  const cards: Card[] = [];
  for (const value of NUMBER_VALUES) {
    for (let i = 0; i < copiesOfNumber(value); i++) {
      cards.push({ id: `n${value}-${i}`, type: 'number', value });
    }
  }
  for (const value of MODIFIER_VALUES) cards.push({ id: `m${value}`, type: 'modifier', value });
  for (const value of ACTION_KINDS) {
    for (let i = 0; i < COPIES_PER_ACTION; i++) {
      cards.push({ id: `${value}-${i}`, type: 'action', value });
    }
  }
  return cards;
}

export const DECK_SIZE = createDeck().length;

export const ACTION_NAMES: Record<ActionKind, string> = {
  freeze: 'Freeze',
  flipThree: 'Flip Three',
  secondChance: 'Second Chance',
};

export const cardName = (card: Card): string =>
  card.type === 'action' ? ACTION_NAMES[card.value] : String(card.value);
