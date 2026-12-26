export const formatPercent = (p: number): string => `${(p * 100).toFixed(1)}%`;

/** Complement of the *displayed* value, so the two figures always add up to 100.0%. */
export const formatComplement = (p: number): string =>
  `${(100 - Number((p * 100).toFixed(1))).toFixed(1)}%`;

/** Percentage-point difference, e.g. 0.30 → 0.2857 gives "1.4". */
export const formatPoints = (delta: number): string => (Math.abs(delta) * 100).toFixed(1);

export type RiskLevel = 'low' | 'medium' | 'high' | 'extreme';

export function riskLevel(p: number): RiskLevel {
  if (p < 0.2) return 'low';
  if (p < 0.4) return 'medium';
  if (p < 0.6) return 'high';
  return 'extreme';
}
