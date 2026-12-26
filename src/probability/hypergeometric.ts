/**
 * Marginalising over cards nobody recorded.
 *
 * N cards are unseen and M of them match the hand, but only n are physically in the deck. The
 * number of matches in the deck, K, is hypergeometric. Averaging the draw over every k gives
 * Σ P(K = k)·k/n = M/N, whatever n is. Exact integers are used so the identity can be checked.
 */
export function choose(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let result = 1n;
  for (let i = 1; i <= Math.min(k, n - k); i++) result = (result * BigInt(n - i + 1)) / BigInt(i);
  return result;
}

/** A ratio of integers far beyond 2^53, to double precision. */
const ratio = (num: bigint, den: bigint): number => Number((num * 10n ** 18n) / den) / 1e18;

export interface MarginalRow {
  /** Matching cards physically in the deck. */
  readonly k: number;
  /** P(K = k) */
  readonly weight: number;
  /** P(match | K = k) = k/n */
  readonly given: number;
}

export interface Marginal {
  readonly rows: readonly MarginalRow[];
  /** Σ weight × given */
  readonly total: number;
  /** True when the sum equals M/N in exact integer arithmetic. */
  readonly equalsDirect: boolean;
}

export function marginalize(unseen: number, matching: number, inDeck: number): Marginal {
  if (inDeck < 1 || inDeck > unseen || matching > unseen) throw new Error('Impossible deck split');
  const ways = choose(unseen, inDeck);
  const rows: MarginalRow[] = [];
  let weighted = 0n;
  for (let k = Math.max(0, inDeck - (unseen - matching)); k <= Math.min(matching, inDeck); k++) {
    const count = choose(matching, k) * choose(unseen - matching, inDeck - k);
    rows.push({ k, weight: ratio(count, ways), given: k / inDeck });
    weighted += count * BigInt(k);
  }
  const den = ways * BigInt(inDeck);
  return {
    rows,
    total: ratio(weighted, den),
    equalsDirect: weighted * BigInt(unseen) === BigInt(matching) * den,
  };
}
