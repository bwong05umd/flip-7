import { useState, type ReactNode } from 'react';
import { analyze } from '../../analysis/analyze';
import { emptySnapshot, patchPlayer, type Snapshot } from '../../analysis/scenario';
import { DECK_SIZE, NUMBER_VALUES, type NumberValue } from '../../engine/cards';
import { formatPercent, formatPoints } from '../../session/format';
import { Contributions } from '../math/Contributions';
import { Frac, setText } from '../math/Frac';
import { HiddenCards } from '../math/HiddenCards';
import { NumberPicker } from '../math/NumberPicker';
import { SampleSpace } from '../math/SampleSpace';
import { hrefOf } from '../shell/route';

function Lesson({
  n,
  title,
  idea,
  children,
}: {
  n: number;
  title: string;
  idea: string;
  children: ReactNode;
}) {
  return (
    <section
      id={`step-${n}`}
      className="panel scroll-mt-4 p-4 sm:p-7"
      aria-labelledby={`lesson-${n}`}
    >
      <p className="mb-1 font-bold">
        <span className="bg-ink text-mustard font-display mr-2 rounded px-2 py-0.5">{n}</span>
        {idea}
      </p>
      <h2 id={`lesson-${n}`} className="font-display mb-3 text-2xl leading-tight sm:text-3xl">
        {title}
      </h2>
      <div className="space-y-4 text-lg leading-relaxed">{children}</div>
    </section>
  );
}

const Formula = ({ children }: { children: ReactNode }) => (
  <p className="bg-ink text-paper flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-3 text-lg font-semibold tabular-nums sm:text-xl">
    {children}
  </p>
);

interface Props {
  onAnalyze: (s: Snapshot) => void;
  onExperiment: (s: Snapshot) => void;
}

/** One hand runs through every lesson, so each idea builds on numbers already on screen. */
export function LearnPage({ onAnalyze, onExperiment }: Props) {
  const [hand, setHand] = useState<NumberValue[]>([3, 7, 12]);
  const [revealed, setRevealed] = useState<NumberValue[]>([]);

  const snapshot = {
    ...patchPlayer(emptySnapshot(2), 0, { faces: hand.map((v) => `number:${v}` as const) }),
    // Reveals stand for cards seen anywhere, so they are not limited by one hand's rules.
    previousRounds: revealed.map((v) => `number:${v}` as const),
  };
  const alone = analyze(snapshot, 'quick', 0)!.trace;
  const { trace } = analyze(snapshot, 'full', 0)!;
  const { num: k, den: n } = trace.duplicate;

  const available = (v: NumberValue): number => trace.remaining.get(`number:${v}`) ?? 0;
  const nextMatch = [...hand].reverse().find((v) => available(v) > 0);
  const nextOther = [...NUMBER_VALUES].reverse().find((v) => !hand.includes(v) && available(v) > 0);
  const changeHand = (h: NumberValue[]) => {
    setHand(h);
    setRevealed([]);
  };
  const delta = trace.probability - alone.probability;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pt-3">
      <div>
        <h1 className="font-display text-3xl leading-tight sm:text-4xl">
          The math behind the bust
        </h1>
        <p className="mt-2 text-lg font-medium">
          Seven ideas from discrete math, one hand of cards. Change the hand and everything below
          recalculates.
        </p>
      </div>

      <div
        className="border-ink bg-paper sticky top-0 z-10 rounded-xl border-3 px-3 py-2"
        aria-live="polite"
      >
        <span className="font-bold tabular-nums">
          H = {setText(hand)}, P(duplicate) = {k}/{n} = {formatPercent(trace.probability)}
        </span>
      </div>

      <Lesson n={1} idea="Multisets" title="The deck is lopsided on purpose">
        <p>
          A set lists things once. The deck repeats them, so it is a <strong>multiset</strong>: each
          value has a multiplicity m. There are twelve 12s, eleven 11s, down to one 1, plus a single
          0.
        </p>
        <SampleSpace remaining={alone.remaining} hand={hand} />
        <Formula>1 + (1 + 2 + … + 12) = 1 + 12·13/2 = 79 number cards</Formula>
        <p>
          Add 6 modifiers and 9 action cards: |D| = {DECK_SIZE}. High cards score more and are also
          the easiest to draw twice.
        </p>
      </Lesson>

      <Lesson n={2} idea="Sets" title="Your hand is a set">
        <p>
          Holding two of the same number is a bust, so a live hand never repeats. Tap cards to build
          one, up to six.
        </p>
        <NumberPicker label="Example hand" value={hand} onChange={changeHand} />
        <Formula>H = {setText(hand)}</Formula>
        <p>The next card x busts you exactly when x ∈ H.</p>
      </Lesson>

      <Lesson n={3} idea="Counting outcomes" title="Probability is a ratio of counts">
        <p>
          The <strong>sample space</strong> Ω is every card you have not seen. After a good shuffle
          each is equally likely to be next, so probability becomes counting:
        </p>
        <Formula>
          P(bust) = <span>matching cards ÷ unseen cards =</span> <Frac {...alone.duplicate} /> ={' '}
          {formatPercent(alone.probability)}
        </Formula>
        <p>
          N = {DECK_SIZE} − {hand.length} cards in your hand = {alone.outcomes}. Your own copy of
          each number is gone too, which is why a 12 leaves 11 behind, not 12.
        </p>
      </Lesson>

      <Lesson n={4} idea="Addition rule" title="Separate dangers add up">
        <Contributions trace={alone} />
        <p>
          The <strong>complement</strong> is everything else: P(safe) = 1 − P(bust) ={' '}
          {formatPercent(1 - alone.probability)}.
        </p>
      </Lesson>

      <Lesson n={5} idea="Conditional probability" title="Every revealed card is evidence">
        <p>
          Someone else turns over a card. It has left the sample space, so you now need the
          probability <em>given</em> what you saw. Reveal some and watch K and N.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            className="btn bg-tomato text-white"
            disabled={nextMatch === undefined}
            onClick={() => setRevealed([...revealed, nextMatch!])}
          >
            Reveal a match{nextMatch !== undefined && ` (${nextMatch})`}
          </button>
          <button
            className="btn bg-[#69b8c1]"
            disabled={nextOther === undefined}
            onClick={() => setRevealed([...revealed, nextOther!])}
          >
            Reveal a non-match{nextOther !== undefined && ` (${nextOther})`}
          </button>
          <button className="btn" disabled={revealed.length === 0} onClick={() => setRevealed([])}>
            Start over
          </button>
        </div>
        <Formula>
          P(bust | seen) = <Frac {...trace.duplicate} /> = {formatPercent(trace.probability)}
          {revealed.length > 0 && (
            <span className="text-mustard">
              {delta >= 0 ? '+' : '−'}
              {formatPoints(delta)} points
            </span>
          )}
        </Formula>
        {revealed.length > 0 && <p>Revealed: {revealed.join(', ')}</p>}
        <p>
          A match shrinks both K and N, and (K−1)/(N−1) is always smaller than K/N while safe cards
          remain. A non-match shrinks only N, so the risk rises although nothing happened to you.
        </p>
      </Lesson>

      <Lesson n={6} idea="Hypergeometric distribution" title="What about cards you never saw?">
        <HiddenCards unseen={trace.outcomes} matching={trace.duplicate.num} />
      </Lesson>

      <Lesson n={7} idea="Law of large numbers" title="Do not take the formula’s word for it">
        <p>
          Repeat the same draw many times and the share of duplicates settles toward {k}/{n}. The
          typical miss after t trials is √(p(1−p)/t), so 100 times more trials gives 10 times the
          precision.
        </p>
        <div className="flex flex-wrap gap-3">
          <button className="btn bg-tomato text-white" onClick={() => onExperiment(snapshot)}>
            Test this hand by experiment
          </button>
          <button className="btn" onClick={() => onAnalyze(snapshot)}>
            Open it in the Analyzer
          </button>
        </div>
        <p>
          One twist: with <strong>Second Chance</strong>, P(duplicate) stays the same formula but
          the first duplicate is absorbed, so P(immediate bust) = 0. They are different events, and{' '}
          <a className="font-bold underline underline-offset-4" href={hrefOf('analyzer')}>
            the Analyzer
          </a>{' '}
          shows them separately.
        </p>
      </Lesson>
    </div>
  );
}
