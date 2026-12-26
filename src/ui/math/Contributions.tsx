import { withArticle } from '../../analysis/scenario';
import type { Trace } from '../../probability/trace';
import { formatPercent } from '../../session/format';
import { Frac } from './Frac';

/** The addition rule, drawn: one segment per number on a 0–100% track. */
export function Contributions({ trace }: { trace: Trace }) {
  const { terms, outcomes, duplicate } = trace;
  const share = (n: number): number => n / outcomes;
  const parts = terms.filter((t) => t.remaining > 0);
  if (terms.length === 0) return <p>Add a number card to see what it contributes.</p>;

  return (
    <div className="space-y-4">
      <div>
        <div
          className="border-ink flex h-11 gap-[2px] overflow-hidden rounded-lg border-3 bg-[#69b8c1]"
          aria-hidden
        >
          {parts.map((t) => (
            <div
              key={t.value}
              title={`${t.value}: ${formatPercent(share(t.remaining))}`}
              className={`grid shrink-0 place-items-center overflow-hidden text-sm font-bold text-white ${trace.protected ? 'bg-mustard text-ink!' : 'bg-tomato'}`}
              style={{ width: `calc(${share(t.remaining) * 100}% - 2px)` }}
            >
              {share(t.remaining) > 0.045 && t.value}
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-sm font-semibold" aria-hidden>
          <span>0%</span>
          <span>All {outcomes} possible cards</span>
          <span>100%</span>
        </div>
      </div>
      <table className="w-full text-left">
        <thead>
          <tr className="border-ink border-b-2 text-sm">
            <th className="py-1">Event</th>
            <th className="py-1 text-center">Probability</th>
            <th className="py-1 text-right">Percent</th>
          </tr>
        </thead>
        <tbody>
          {terms.map((t) => (
            <tr key={t.value} className="border-ink/15 border-b">
              <td className="py-1.5">Drawing {withArticle(t.value)}</td>
              <td className="py-1.5 text-center">
                <Frac num={t.remaining} den={outcomes} />
              </td>
              <td className="py-1.5 text-right tabular-nums">
                {formatPercent(share(t.remaining))}
              </td>
            </tr>
          ))}
          <tr className="font-bold">
            <td className="py-2">Any duplicate (sum)</td>
            <td className="py-2 text-center">
              <Frac {...duplicate} />
            </td>
            <td className="py-2 text-right tabular-nums">{formatPercent(share(duplicate.num))}</td>
          </tr>
        </tbody>
      </table>
      <p>
        One card cannot be two numbers at once. These events are <strong>mutually exclusive</strong>
        , so nothing is counted twice and their probabilities simply add.
      </p>
      {trace.protected && (
        <p>
          <strong>Second Chance is active.</strong> The sum above is the chance of a duplicate. The
          first duplicate is absorbed, so the chance of an immediate bust is 0.
        </p>
      )}
    </div>
  );
}
