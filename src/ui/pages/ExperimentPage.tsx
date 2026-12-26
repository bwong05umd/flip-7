import { useEffect, useRef, useState } from 'react';
import {
  newTally,
  runTrials,
  standardError,
  type Experiment,
  type Tally,
} from '../../experiment/monteCarlo';
import { toNumber } from '../../probability/fraction';
import { formatPercent } from '../../session/format';
import { Frac, setText } from '../math/Frac';
import { hrefOf } from '../shell/route';

const BATCHES = [1, 100, 1_000, 10_000, 100_000];
const MAX_TRIALS = 1_000_000;
const FRAMES = 45;
const fmt = (n: number): string => n.toLocaleString('en-US');
const seed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

export function ExperimentPage({ experiment }: { experiment: Experiment }) {
  const { trace, title } = experiment;
  const [tally, setTally] = useState<Tally>(() => newTally(seed()));
  const [hidden, setHidden] = useState(0);
  const [queue, setQueue] = useState<{ left: number; step: number } | null>(null);
  const frame = useRef(0);

  // Spread a batch over many frames, so the curve visibly settles and the page stays responsive.
  useEffect(() => {
    if (!queue) return;
    frame.current = requestAnimationFrame(() => {
      const n = Math.min(queue.left, queue.step);
      setTally((t) => runTrials(trace, t, n, hidden));
      setQueue(queue.left > n ? { ...queue, left: queue.left - n } : null);
    });
    return () => cancelAnimationFrame(frame.current);
  }, [queue, trace, hidden]);

  const run = (n: number) => setQueue({ left: n, step: Math.ceil(n / FRAMES) });
  const reset = () => {
    setQueue(null);
    setTally(newTally(seed()));
  };

  const p = toNumber(trace.duplicate);
  const { trials } = tally;
  const observed = trials ? tally.duplicates / trials : null;
  const se = trials ? standardError(p, trials) : null;
  const event = trace.protected ? 'duplicate' : 'bust';

  return (
    <div className="space-y-4 pt-2">
      <div>
        <h1 className="font-display text-2xl leading-tight sm:text-3xl">Experiment Lab</h1>
        <p className="max-w-3xl font-medium">
          The formula says one thing. Does random chance agree? Each trial draws one card from the
          same {trace.outcomes} possible cards, puts it back, and notes whether it matched the hand.
        </p>
      </div>

      <div className="grid items-start gap-4 *:min-w-0 lg:grid-cols-[1fr_1.6fr]">
        <section className="panel space-y-4 p-4 sm:p-5" aria-label="Setup">
          <div>
            <h2 className="font-display text-lg">{title}</h2>
            <p className="mt-1 text-lg font-semibold">H = {setText(trace.hand)}</p>
            <p className="mt-1 text-lg font-semibold">
              P({event}) = <Frac {...trace.duplicate} /> = {formatPercent(p)}
            </p>
            {trace.protected && (
              <p className="mt-1">
                Second Chance absorbs the first duplicate, so this tests P(duplicate). Immediate
                busts stay at {tally.busts}.
              </p>
            )}
            <a
              className="mt-2 inline-block font-bold underline underline-offset-4"
              href={hrefOf('analyzer')}
            >
              Change the hand
            </a>
          </div>
          <div role="group" aria-label="Run trials">
            <h3 className="mb-2 font-bold">Draw more cards</h3>
            <div className="flex flex-wrap gap-2">
              {BATCHES.map((n) => (
                <button
                  key={n}
                  className="btn bg-mustard px-3 py-1.5"
                  disabled={queue !== null || trials + n > MAX_TRIALS}
                  onClick={() => run(n)}
                >
                  +{fmt(n)}
                </button>
              ))}
              <button className="btn px-3 py-1.5" disabled={trials === 0} onClick={reset}>
                Reset
              </button>
            </div>
          </div>
          <details>
            <summary className="cursor-pointer font-bold">Hide some cards first</summary>
            <label className="mt-2 block">
              Before each draw, set aside {hidden} random unseen cards
              <input
                type="range"
                min={0}
                max={trace.outcomes - 1}
                value={hidden}
                onChange={(e) => {
                  setHidden(Number(e.target.value));
                  reset();
                }}
                className="accent-ink block w-full"
              />
            </label>
            <p className="mt-1 text-sm">
              This mimics cards that left the deck without being recorded. The result still settles
              at {trace.duplicate.num}/{trace.duplicate.den}, which is the exchangeability argument
              in action.
            </p>
          </details>
        </section>

        <section className="panel space-y-4 p-4 sm:p-5" aria-label="Outcome">
          <dl
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            data-testid="stats"
            data-trials={trials}
          >
            <Stat label="Calculated" value={formatPercent(p)} />
            <Stat
              label={`Observed in ${fmt(trials)}`}
              value={observed === null ? 'None yet' : formatPercent(observed)}
            />
            <Stat
              label="Difference"
              value={observed === null ? '–' : `${(Math.abs(observed - p) * 100).toFixed(2)} pts`}
            />
            <Stat
              label="Typical miss"
              value={se === null ? '–' : `±${(se * 100).toFixed(2)} pts`}
            />
          </dl>
          <Convergence tally={tally} p={p} />
          <p>
            {observed === null || se === null
              ? 'Run some trials to begin.'
              : verdict(Math.abs(observed - p), se, trials)}
          </p>
          <details open>
            <summary className="cursor-pointer font-bold">Results by number</summary>
            <table className="mt-2 w-full text-left tabular-nums">
              <thead>
                <tr className="border-ink border-b-2 text-sm">
                  <th className="py-1">Card drawn</th>
                  <th className="py-1 text-right">Expected</th>
                  <th className="py-1 text-right">Observed</th>
                </tr>
              </thead>
              <tbody>
                {trace.terms.map((t) => (
                  <tr key={t.value} className="border-ink/15 border-b">
                    <th scope="row" className="py-1">
                      {t.value}
                    </th>
                    <td className="py-1 text-right">
                      {fmt(Math.round((trials * t.remaining) / trace.outcomes))}
                    </td>
                    <td className="py-1 text-right">{fmt(tally.byNumber.get(t.value) ?? 0)}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <th scope="row" className="py-1">
                    Any duplicate
                  </th>
                  <td className="py-1 text-right">{fmt(Math.round(trials * p))}</td>
                  <td className="py-1 text-right" data-testid="observed-total">
                    {fmt(tally.duplicates)}
                  </td>
                </tr>
              </tbody>
            </table>
          </details>
        </section>
      </div>
    </div>
  );
}

function verdict(miss: number, se: number, trials: number): string {
  if (se === 0) return 'This outcome is certain, so there is nothing to vary.';
  if (trials < 30) return 'Too few trials to judge. Small samples swing widely.';
  const z = miss / se;
  if (z <= 2)
    return `The miss is ${z.toFixed(1)} times the typical size. Results within 2 happen about 95% of the time, so experiment and formula agree.`;
  return `The miss is ${z.toFixed(1)} times the typical size. That happens in roughly 1 run in 20 by luck alone. Add trials and it should shrink.`;
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="border-ink flex flex-col-reverse justify-end rounded-xl border-3 bg-white px-3 py-2">
    <dd className="font-display text-xl">{value}</dd>
    <dt className="text-sm font-semibold">{label}</dt>
  </div>
);

const W = 640;
const H = 280;
const PAD = { left: 46, right: 16, top: 14, bottom: 38 };

/** Running proportion on a log scale, inside the band that holds 95% of runs. */
function Convergence({ tally, p }: { tally: Tally; p: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const decades = Math.max(3, Math.ceil(Math.log10(Math.max(tally.trials, 1))));
  const spread = Math.max(0.12, 2.2 * standardError(p, 30));
  // Start at zero when that costs little height, so early runs of 0% are not cut off.
  const low = p < 0.4 ? 0 : p - spread;
  const high = Math.min(1, p + spread);
  const x = (n: number): number =>
    PAD.left + (Math.log10(n) / decades) * (W - PAD.left - PAD.right);
  const y = (v: number): number =>
    PAD.top +
    ((high - Math.min(high, Math.max(low, v))) / (high - low)) * (H - PAD.top - PAD.bottom);

  const grid = Array.from({ length: 81 }, (_, i) => 10 ** ((i / 80) * decades));
  const edge = (sign: 1 | -1) => (n: number) =>
    `${x(n).toFixed(1)} ${y(p + sign * 1.96 * standardError(p, n)).toFixed(1)}`;
  const band = `M${grid.map(edge(1)).join('L')}L${[...grid].reverse().map(edge(-1)).join('L')}Z`;
  const line = tally.path
    .map((q, i) => `${i ? 'L' : 'M'}${x(q.trials).toFixed(1)} ${y(q.proportion).toFixed(1)}`)
    .join('');
  const point = hover === null ? tally.path.at(-1) : tally.path[hover];

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-sm:[&_text]:text-[19px]"
        role="img"
        aria-label={`Observed share of duplicates after ${tally.trials} trials, against the calculated ${formatPercent(p)}`}
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          if (tally.path.length === 0) return;
          const box = e.currentTarget.getBoundingClientRect();
          const vx = ((e.clientX - box.left) / box.width) * W;
          let best = 0;
          tally.path.forEach((q, i) => {
            if (Math.abs(x(q.trials) - vx) < Math.abs(x(tally.path[best]!.trials) - vx)) best = i;
          });
          setHover(best);
        }}
      >
        <path d={band} fill="#69b8c1" opacity="0.4" />
        {[low, p, high].map((v, i) => (
          <text
            key={i}
            x={PAD.left - 6}
            y={y(v)}
            textAnchor="end"
            dominantBaseline="central"
            fontSize="13"
            fontWeight={i === 1 ? 700 : 400}
            fill="#17223b"
          >
            {(v * 100).toFixed(0)}%
          </text>
        ))}
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={y(p)}
          y2={y(p)}
          stroke="#17223b"
          strokeWidth="2"
          strokeDasharray="6 5"
        />
        {Array.from({ length: decades + 1 }, (_, d) => (
          <text
            key={d}
            x={x(10 ** d)}
            y={H - 22}
            textAnchor={d === decades ? 'end' : 'middle'}
            fontSize="13"
            fill="#17223b"
          >
            {fmt(10 ** d)}
          </text>
        ))}
        <text x={(W + PAD.left) / 2} y={H - 4} textAnchor="middle" fontSize="13" fill="#17223b">
          Trials (each step is 10 times more)
        </text>
        <path d={line} fill="none" stroke="#e8432e" strokeWidth="2.500" strokeLinejoin="round" />
        {point && (
          <circle
            cx={x(point.trials)}
            cy={y(point.proportion)}
            r="5"
            fill="#e8432e"
            stroke="#fffdf6"
            strokeWidth="2"
          />
        )}
      </svg>
      <figcaption className="flex min-h-6 flex-wrap items-center gap-x-4 text-sm font-semibold">
        {hover !== null && point ? (
          `After ${fmt(point.trials)}: ${formatPercent(point.proportion)}`
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="bg-tomato h-1 w-5" aria-hidden /> Observed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="border-ink w-5 border-t-2 border-dashed" aria-hidden /> Calculated
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 bg-[#69b8c1]/50" aria-hidden /> 95% of runs land here
            </span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
