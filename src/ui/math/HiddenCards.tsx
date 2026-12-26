import { useState } from 'react';
import { marginalize } from '../../probability/hypergeometric';
import { formatPercent } from '../../session/format';
import { Frac } from './Frac';

interface Props {
  /** N: cards not accounted for. */
  unseen: number;
  /** K: how many of those match the hand. */
  matching: number;
  /** Cards physically in the deck, when counted. */
  fixedDeck?: number | null;
}

/** Shows that not knowing where unseen cards are does not change the average. */
export function HiddenCards({ unseen, matching, fixedDeck }: Props) {
  const [hidden, setHidden] = useState(20);
  const inDeck = fixedDeck ?? Math.max(1, unseen - Math.min(hidden, unseen - 1));
  const m = marginalize(unseen, matching, inDeck);
  const peak = Math.max(...m.rows.map((r) => r.weight));
  // The far tails are invisible; the total below still includes them.
  const rows = m.rows.filter((r) => r.weight >= 0.0005);

  return (
    <div className="space-y-3">
      <p>
        {unseen} cards are unseen and {matching} of them match. Suppose only {inDeck} are really in
        the deck and {unseen - inDeck} went unrecorded. The deck could then hold any number k of
        matches, with these probabilities:
      </p>
      {fixedDeck == null && (
        <label className="block font-bold">
          Unrecorded cards: {unseen - inDeck}
          <input
            type="range"
            min={0}
            max={unseen - 1}
            value={unseen - inDeck}
            onChange={(e) => setHidden(Number(e.target.value))}
            className="accent-ink mt-1 block w-full"
          />
        </label>
      )}
      <div className="max-h-64 overflow-y-auto">
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="bg-paper sticky top-0">
            <tr className="border-ink border-b-2">
              <th className="py-1 pr-2">k</th>
              <th className="w-1/2 py-1">P(K = k)</th>
              <th className="py-1 text-right">P(match | k)</th>
              <th className="py-1 text-right">Product</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <td className="pr-2 font-bold">{r.k}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <span className="block h-3 flex-1">
                      <span
                        className="bg-ink block h-full rounded-r"
                        style={{ width: `${(r.weight / peak) * 100}%` }}
                      />
                    </span>
                    <span className="w-14 text-right">{formatPercent(r.weight)}</span>
                  </span>
                </td>
                <td className="text-right">
                  {r.k}/{inDeck}
                </td>
                <td className="text-right">{(r.weight * r.given).toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-lg" data-testid="marginal-total">
        Σ P(K = k) · k/{inDeck} = {m.total.toFixed(4)} {m.equalsDirect ? '=' : '≠'}{' '}
        <Frac num={matching} den={unseen} />
      </p>
      <p>
        The total is always {matching}/{unseen}, however many cards are hidden. In a well-shuffled
        deck every unseen card is <strong>exchangeable</strong>: the next draw is as likely to be
        any one of them, whether or not the others are in the deck. This fails if the missing cards
        were missed <em>because of</em> what they were.
      </p>
    </div>
  );
}
