import { useState } from 'react';
import { analyze } from '../../analysis/analyze';
import { emptySnapshot, patchPlayer, type Snapshot } from '../../analysis/scenario';
import type { NumberValue } from '../../engine/cards';
import { formatPercent } from '../../session/format';
import { Frac, setText } from '../math/Frac';
import { NumberPicker } from '../math/NumberPicker';
import { SampleSpace } from '../math/SampleSpace';
import { hrefOf, type Route } from '../shell/route';

const EXHIBITS: { route: Route; title: string; text: string }[] = [
  {
    route: 'learn',
    title: 'Learn the math',
    text: 'Sets, counting, conditioning and hidden cards, in seven short steps you can poke at.',
  },
  {
    route: 'analyzer',
    title: 'Analyze a real hand',
    text: 'Rebuild a moment from your own game and get the odds with every step shown.',
  },
  {
    route: 'experiment',
    title: 'Test it by experiment',
    text: 'Draw thousands of random cards and watch the result close in on the formula.',
  },
  {
    route: 'play',
    title: 'Watch it in play',
    text: 'Play against simulated opponents while the odds move with each card.',
  },
];

export function HomePage({ onAnalyze }: { onAnalyze: (s: Snapshot) => void }) {
  const [hand, setHand] = useState<NumberValue[]>([3, 7, 12]);
  const snapshot = patchPlayer(emptySnapshot(3), 0, {
    faces: hand.map((v) => `number:${v}` as const),
  });
  const { trace } = analyze(snapshot, 'quick', 0)!;

  return (
    <div className="space-y-6 pt-4 sm:space-y-8 sm:pt-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl leading-[1.05] text-balance sm:text-5xl">
          What are the odds the next card busts you?
        </h1>
        <p className="mt-3 text-lg font-medium sm:text-xl">
          In Flip 7 you lose the round by drawing a number you already hold. Pick a hand and see the
          discrete math that decides it.
        </p>
      </div>

      <section className="panel grid gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_1.1fr]" aria-label="Try it">
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-xl">Pick a hand</h2>
          <NumberPicker label="Your hand" value={hand} onChange={setHand} />
          <div
            className="bg-ink text-paper mt-auto rounded-xl p-4"
            aria-live="polite"
            data-testid="home-result"
          >
            <p className="text-lg">H = {setText(hand)}</p>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-bold sm:text-3xl">
              P(bust) = <Frac {...trace.bust} /> =
              <span className="font-display text-mustard text-4xl sm:text-5xl">
                {formatPercent(trace.probability)}
              </span>
            </p>
            <p className="mt-3">
              {trace.bust.num} matching cards out of {trace.outcomes} you have not seen.
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display mb-3 text-xl">All 94 cards</h2>
            <SampleSpace remaining={trace.remaining} hand={trace.hand} />
          </div>
          <button
            className="btn bg-tomato py-3 text-lg text-white"
            onClick={() => onAnalyze(snapshot)}
          >
            See every step for this hand
          </button>
        </div>
      </section>

      <nav aria-label="Exhibits" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {EXHIBITS.map((e) => (
          <a
            key={e.route}
            href={hrefOf(e.route)}
            className="panel hover:bg-mustard p-4 transition-[translate,background-color] duration-150 hover:-translate-y-1"
          >
            <h2 className="font-display text-lg leading-tight">{e.title}</h2>
            <p className="mt-2 leading-snug">{e.text}</p>
          </a>
        ))}
      </nav>
    </div>
  );
}
