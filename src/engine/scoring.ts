import type { ModifierCard, NumberCard } from './cards';

export const FLIP7_COUNT = 7;
export const FLIP7_BONUS = 15;
export const WINNING_SCORE = 200;

export interface ScoreBreakdown {
  numberSum: number;
  doubled: boolean;
  modifierSum: number;
  flip7Bonus: number;
  total: number;
}

/** Official order: numbers, then x2 (numbers only), then + modifiers, then the +15 bonus. */
export function scoreHand(
  numbers: readonly NumberCard[],
  modifiers: readonly ModifierCard[],
  busted = false,
): ScoreBreakdown {
  if (busted) return { numberSum: 0, doubled: false, modifierSum: 0, flip7Bonus: 0, total: 0 };
  const numberSum = numbers.reduce((sum, c) => sum + c.value, 0);
  const doubled = modifiers.some((c) => c.value === 'x2');
  const modifierSum = modifiers.reduce(
    (sum, c) => sum + (c.value === 'x2' ? 0 : Number(c.value.slice(1))),
    0,
  );
  const flip7Bonus = new Set(numbers.map((c) => c.value)).size >= FLIP7_COUNT ? FLIP7_BONUS : 0;
  return {
    numberSum,
    doubled,
    modifierSum,
    flip7Bonus,
    total: numberSum * (doubled ? 2 : 1) + modifierSum + flip7Bonus,
  };
}
