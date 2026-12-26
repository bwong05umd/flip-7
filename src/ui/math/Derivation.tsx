import type { ReactNode } from 'react';
import { faceName } from '../../analysis/scenario';
import { complement, simplify, toNumber } from '../../probability/fraction';
import type { Trace } from '../../probability/trace';
import { formatPercent } from '../../session/format';
import { Frac, setText } from './Frac';
import { SampleSpace } from './SampleSpace';

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-ink/20 border-b-2 pb-4 last:border-b-0 last:pb-0">
      <h4 className="mb-1.5 font-bold">{title}</h4>
      <div className="space-y-2">{children}</div>
    </li>
  );
}

const Line = ({ children }: { children: ReactNode }) => (
  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg tabular-nums">{children}</p>
);

/** Every step from the entered cards to the percentage. */
export function Derivation({ trace }: { trace: Trace }) {
  const { terms, outcomes, deckSize, seenTotal, duplicate, bust } = trace;
  const seen = trace.observations.filter((o) => o.faces.length > 0);
  const result = trace.protected ? duplicate : bust;
  const simple = simplify(result);
  const event = trace.protected ? 'duplicate' : 'bust';
  const reduced = result.num > 0 && simple.den !== result.den;

  return (
    <ol className="space-y-4" data-testid="derivation">
      <Step title="1. The hand is a set">
        <Line>H = {setText(trace.hand)}</Line>
        <p>A set has no repeats, which is the rule itself: a repeat busts you.</p>
      </Step>

      <Step title="2. The deck is a multiset">
        <p className="text-lg tabular-nums">
          D = {'{'}0<sup>1</sup>, 1<sup>1</sup>, 2<sup>2</sup>, 3<sup>3</sup>, …, 12<sup>12</sup>
          {'}'} + 6 modifiers + 9 actions
        </p>
        <Line>|D| = {deckSize}</Line>
        <p>Each exponent is the number of copies printed.</p>
      </Step>

      <Step title="3. Remove every card that was seen">
        {seen.length === 0 ? (
          <p>No cards seen yet.</p>
        ) : (
          <ul className="space-y-0.5">
            {seen.map((o, i) => (
              <li key={i}>
                <strong>{o.label}</strong> ({o.faces.length}): {o.faces.map(faceName).join(', ')}
              </li>
            ))}
          </ul>
        )}
        <Line>
          N = {deckSize} − {seenTotal} = <strong>{outcomes}</strong>
        </Line>
        <p>N is the size of the sample space: every card the next draw could be.</p>
        <SampleSpace remaining={trace.remaining} hand={trace.hand} isProtected={trace.protected} />
      </Step>

      <Step title="4. Count the matching cards">
        {terms.length === 0 ? (
          <p>With no numbers in the hand, nothing can match.</p>
        ) : (
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr className="border-ink border-b-2 text-sm">
                <th className="py-1">Number</th>
                <th className="py-1">Printed − seen = left</th>
                <th className="py-1">Seen where</th>
              </tr>
            </thead>
            <tbody>
              {terms.map((t) => (
                <tr key={t.value} className="border-ink/15 border-b align-top">
                  <th scope="row" className="py-1.5">
                    {t.value}
                  </th>
                  <td className="py-1.5">
                    {t.original} − {t.seenTotal} = <strong>{t.remaining}</strong>
                  </td>
                  <td className="py-1.5 text-sm">
                    {t.seen.map((s) => `${s.label}${s.count > 1 ? ` ×${s.count}` : ''}`).join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Line>
          K = {terms.map((t) => t.remaining).join(' + ') || 0}
          {terms.length > 1 && <> = {duplicate.num}</>}
        </Line>
      </Step>

      <Step title="5. Divide">
        <Line>
          P({event}) = <span aria-hidden>K / N =</span> <Frac {...result} />
          {reduced && (
            <>
              = <Frac {...simple} />
            </>
          )}
          ≈ {toNumber(result).toFixed(4)} = <strong>{formatPercent(toNumber(result))}</strong>
        </Line>
        <p>Dividing counts is valid because every unseen card is equally likely to be next.</p>
      </Step>

      {trace.protected && (
        <Step title="6. Apply Second Chance">
          <Line>
            P(immediate bust) = <Frac {...bust} /> = <strong>0.0%</strong>
          </Line>
          <p>
            A duplicate still turns up with probability {formatPercent(toNumber(duplicate))}, but it
            is discarded together with the Second Chance card.
          </p>
        </Step>
      )}

      <Step title={`${trace.protected ? 7 : 6}. Check with the complement`}>
        <Line>
          P(no {event}) = 1 − P({event}) = <Frac {...complement(result)} /> ≈{' '}
          {toNumber(complement(result)).toFixed(4)}
        </Line>
      </Step>
    </ol>
  );
}
