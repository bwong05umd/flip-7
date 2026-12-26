export interface Fraction {
  readonly num: number;
  readonly den: number;
}

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export function simplify({ num, den }: Fraction): Fraction {
  const g = gcd(num, den) || 1;
  return { num: num / g, den: den / g };
}

export const complement = ({ num, den }: Fraction): Fraction => ({ num: den - num, den });
export const toNumber = ({ num, den }: Fraction): number => (den === 0 ? 0 : num / den);
export const showFraction = ({ num, den }: Fraction): string => `${num}/${den}`;
