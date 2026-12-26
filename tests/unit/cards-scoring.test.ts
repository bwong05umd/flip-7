import { describe, expect, it } from 'vitest';
import { createDeck, faceOf, type ModifierCard, type NumberCard } from '../../src/engine/cards';
import { scoreHand } from '../../src/engine/scoring';

const nums = (...v: number[]) =>
  v.map((value, i) => ({ id: `${i}`, type: 'number', value }) as NumberCard);
const mods = (...v: string[]) =>
  v.map((value) => ({ id: value, type: 'modifier', value }) as ModifierCard);

describe('deck', () => {
  it('matches the official 94-card composition', () => {
    const deck = createDeck();
    const count = (face: string) => deck.filter((c) => faceOf(c) === face).length;
    expect(deck).toHaveLength(94);
    expect(new Set(deck.map((c) => c.id)).size).toBe(94);
    expect(count('number:0')).toBe(1);
    for (let v = 1; v <= 12; v++) expect(count(`number:${v}`)).toBe(v);
    for (const m of ['+2', '+4', '+6', '+8', '+10', 'x2']) expect(count(`modifier:${m}`)).toBe(1);
    for (const a of ['freeze', 'flipThree', 'secondChance']) expect(count(`action:${a}`)).toBe(3);
  });
});

describe('scoring (rulebook examples)', () => {
  it.each([
    [[3, 11, 5, 7, 10], [], 36],
    [[3, 11, 5, 7, 10], ['x2'], 72],
    [[3, 11, 5, 7, 10], ['+10'], 46],
    [[3, 11, 5, 7, 10, 9, 4], [], 64],
    [[11, 5, 12], ['+4'], 32],
    [[], ['x2'], 0],
    [[], ['+6'], 6],
    [[3, 4], ['x2', '+10'], 24],
    [[0, 1, 2, 3, 4, 5, 6], ['x2', '+2'], 59],
  ])('%j with %j scores %i', (n, m, total) => {
    expect(scoreHand(nums(...n), mods(...m)).total).toBe(total);
  });

  it('scores nothing after a bust', () => {
    expect(scoreHand(nums(12, 12), mods('+10'), true).total).toBe(0);
  });
});
