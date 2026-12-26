import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { PlayerStatus } from '../engine/state';
import type { BustRisk } from '../probability/bust';
import { formatComplement, formatPercent, riskLevel, type RiskLevel } from '../session/format';
import type { Notice } from '../session/narrate';

const TEXT: Record<RiskLevel, string> = {
  low: 'text-risk-low',
  medium: 'text-risk-medium',
  high: 'text-risk-high',
  extreme: 'text-risk-extreme',
};
const FILL: Record<RiskLevel, string> = {
  low: 'bg-risk-low',
  medium: 'bg-risk-medium',
  high: 'bg-risk-high',
  extreme: 'bg-risk-extreme',
};
const LEVEL_NAME: Record<RiskLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  extreme: 'Extreme',
};
const OUT_TEXT: Record<Exclude<PlayerStatus, 'active'>, string> = {
  stayed: 'You stayed. Your points are safe.',
  frozen: 'You are frozen. Your points are safe.',
  busted: 'You busted this round.',
};

/** Counts smoothly to the new value; the real value is always in the DOM for assistive tech. */
function AnimatedPercent({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const reduced = useReducedMotion();
  useEffect(() => {
    const controls = animate(shown.current, value, {
      duration: reduced ? 0 : 0.45,
      ease: 'easeOut',
      onUpdate: (v) => {
        shown.current = v;
        if (ref.current) ref.current.textContent = formatPercent(v);
      },
    });
    return () => controls.stop();
  }, [value, reduced]);
  return <span ref={ref} aria-hidden />;
}

function NoticeBubble({ notice }: { notice: Notice }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timer);
  }, []);
  const icon = { up: '▲', down: '▼', same: '◆' }[notice.direction];
  return (
    <AnimatePresence>
      {visible && (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="border-ink bg-paper text-ink flex gap-2 rounded-lg border-2 px-2.5 py-1.5 text-sm leading-tight font-semibold"
          data-testid="notice"
        >
          <span aria-hidden>{icon}</span>
          {notice.text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

interface Props {
  risk: BustRisk | null;
  status: PlayerStatus;
  notice: Notice | null;
  onAnalyze: () => void;
}

export function RiskMeter({ onAnalyze, risk, status, notice }: Props) {
  const p = risk?.probability ?? 0;
  const level = riskLevel(p);

  return (
    <section
      aria-label="Bust probability"
      className="border-ink bg-ink text-paper relative rounded-2xl border-3 p-3 sm:p-4"
      data-testid="risk-meter"
      data-probability={risk ? p : ''}
      data-bust-cards={risk?.bustCards ?? ''}
      data-total-cards={risk?.totalCards ?? ''}
    >
      {risk ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold sm:text-base">Bust probability, next card</h2>
              <div
                className={`font-display text-5xl leading-none tabular-nums sm:text-6xl ${TEXT[level]}`}
              >
                <AnimatedPercent value={p} />
                <span className="sr-only">
                  {formatPercent(p)}. {LEVEL_NAME[level]} risk.
                </span>
              </div>
            </div>
            <div className="pb-0.5 text-right text-sm leading-tight sm:text-base">
              <div className={`font-bold ${TEXT[level]}`} aria-hidden>
                {LEVEL_NAME[level]} risk
              </div>
              <div>
                <strong>{formatComplement(p)}</strong> no bust
              </div>
            </div>
          </div>

          {/* A test tube that fills with risk. Notches sit on the colour thresholds. */}
          <div
            className="border-paper relative mt-2.5 h-5 overflow-hidden rounded-l-sm rounded-r-full border-2"
            aria-hidden
          >
            <div
              className={`h-full w-full origin-left transition-[scale,background-color] duration-500 ease-out ${FILL[level]}`}
              style={{ scale: `${p} 1` }}
            />
            {[20, 40, 60].map((t) => (
              <div
                key={t}
                className="bg-paper/70 absolute top-0 h-2 w-0.5"
                style={{ left: `${t}%` }}
              />
            ))}
          </div>

          <p className="mt-2 text-sm sm:text-base" data-testid="risk-counts">
            {risk.protected ? (
              <>
                <strong>Second Chance active.</strong> {risk.duplicateCards} of {risk.totalCards}{' '}
                cards would use it up.
              </>
            ) : (
              <>
                <strong>
                  {risk.bustCards} bust {risk.bustCards === 1 ? 'card' : 'cards'}
                </strong>{' '}
                out of {risk.totalCards} possible cards
              </>
            )}
          </p>

          <div
            className="pointer-events-none absolute inset-x-0 bottom-full mb-1.5 lg:static lg:mt-2 lg:mb-0 lg:min-h-12"
            aria-live="polite"
          >
            {notice && <NoticeBubble key={notice.id} notice={notice} />}
          </div>

          <details className="mt-1.5 text-sm">
            <summary className="cursor-pointer font-bold underline decoration-2 underline-offset-4">
              How is this calculated?
            </summary>
            <Calculation risk={risk} />
            <button
              className="text-mustard mt-2 font-bold underline underline-offset-4"
              onClick={onAnalyze}
            >
              Replay this game in the Analyzer
            </button>
          </details>
        </>
      ) : (
        <p className="py-4 text-lg font-bold">{status !== 'active' && OUT_TEXT[status]}</p>
      )}
    </section>
  );
}

function Calculation({ risk }: { risk: BustRisk }) {
  const terms = risk.matches.map((m) => m.remaining).join(' + ') || '0';
  return (
    <div className="mt-2 max-h-44 space-y-2 overflow-y-auto" data-testid="calculation">
      <p>Copies of your numbers still in the deck, divided by all cards still in the deck:</p>
      {risk.matches.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {risk.matches.map((m) => (
            <li key={m.value} className="border-paper/60 rounded-md border-2 px-2 py-0.5">
              <strong>{m.value}</strong>: {m.remaining} left
            </li>
          ))}
        </ul>
      )}
      <p className="font-bold">
        ({terms}) / {risk.totalCards} ={' '}
        {formatPercent(risk.totalCards ? risk.duplicateCards / risk.totalCards : 0)}
        {risk.protected && ', but Second Chance absorbs the first duplicate, so 0.0%'}
      </p>
      <p>
        The count leaves out every card on the table and in the discard pile, for all players. It
        covers one card only, and never looks at the deck order.
      </p>
    </div>
  );
}
