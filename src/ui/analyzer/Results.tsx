import { useState, type ReactNode } from 'react';
import {
  analyze,
  assumptions,
  beforeBust,
  cardsMissing,
  ineligibleReason,
  interpret,
  knownFacts,
  LEVELS,
  missingInfo,
  nextRevealRange,
  type Analysis,
  type Certainty,
  type Level,
} from '../../analysis/analyze';
import { faceName, type Snapshot } from '../../analysis/scenario';
import { showFraction, simplify, toNumber } from '../../probability/fraction';
import { formatComplement, formatPercent, formatPoints } from '../../session/format';
import { Contributions } from '../math/Contributions';
import { Derivation } from '../math/Derivation';
import { Frac, setText } from '../math/Frac';
import { HiddenCards } from '../math/HiddenCards';
import { WhatIf } from './WhatIf';

export const LEVEL_NAMES: Record<Level, string> = {
  quick: 'Quick',
  table: 'Table',
  full: 'Full game',
};

const CERTAINTY: Record<Certainty, { label: string; text: string; className: string }> = {
  exact: {
    label: 'Exact',
    text: 'The remaining deck is fully known, so this is the true probability.',
    className: 'bg-risk-low',
  },
  conditional: {
    label: 'Conditional',
    text: 'True given only the cards you entered, if any missing ones are missing at random.',
    className: 'bg-mustard',
  },
  estimate: {
    label: 'Estimate',
    text: 'Rests on an assumed deck. Other information could change it.',
    className: 'bg-[#ffb48f]',
  },
};

export function Headline({ analysis, name }: { analysis: Analysis; name: string }) {
  const { trace, certainty } = analysis;
  const c = CERTAINTY[certainty];
  const simple = simplify(trace.bust);
  return (
    <div
      className="bg-ink text-paper rounded-xl p-4"
      data-testid="result"
      data-bust={`${trace.bust.num}/${trace.bust.den}`}
      data-certainty={certainty}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">{name === 'You' ? 'Your' : `${name}’s`} next card busts</h3>
        <span className={`text-ink rounded-md px-2 py-0.5 text-sm font-bold ${c.className}`}>
          {c.label}
        </span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1" aria-live="polite">
        <span className="font-display text-mustard text-5xl leading-tight tabular-nums">
          {formatPercent(trace.probability)}
        </span>
        <span className="text-2xl font-bold">
          <Frac {...trace.bust} />
          {trace.bust.num > 0 && simple.den !== trace.bust.den && (
            <>
              {' '}
              = <Frac {...simple} />
            </>
          )}
        </span>
        <span className="text-sm font-semibold">{formatComplement(trace.probability)} no bust</span>
      </p>
      {trace.protected && (
        <p className="mt-1 font-semibold">
          Duplicate: {trace.duplicate.num}/{trace.duplicate.den} ={' '}
          {formatPercent(trace.duplicate.num / trace.duplicate.den)}, absorbed by Second Chance
        </p>
      )}
      <p className="mt-2 text-sm">{c.text}</p>
    </div>
  );
}

/** The same hand at each level, so the value of extra information is visible. */
function Ladder({ snapshot, seat, level }: { snapshot: Snapshot; seat: number; level: Level }) {
  const rows = LEVELS.map((l) => analyze(snapshot, l, seat)!);
  // Under Second Chance every bust figure is 0, so compare the duplicates it might absorb.
  const shielded = rows[0]!.trace.protected;
  const quick = toNumber(rows[0]!.trace.duplicate);
  return (
    <table className="w-full text-left tabular-nums" data-testid="ladder">
      <thead>
        <tr className="border-ink border-b-2 text-sm">
          <th className="py-1">Cards counted</th>
          <th className="py-1">{shielded ? 'Duplicate odds' : 'Bust odds'}</th>
          <th className="py-1 text-right">Change from Quick</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((a) => {
          const delta = toNumber(a.trace.duplicate) - quick;
          return (
            <tr
              key={a.level}
              className={`border-ink/15 border-b ${a.level === level ? 'bg-mustard/40 font-bold' : ''}`}
            >
              <th scope="row" className="py-1.5 pl-1.5">
                {{ quick: 'This hand', table: '+ other hands', full: '+ discards' }[a.level]}
              </th>
              <td className="py-1.5">
                {showFraction(a.trace.duplicate)} = {formatPercent(toNumber(a.trace.duplicate))}
              </td>
              <td className="py-1.5 pr-1.5 text-right">
                {a.level === 'quick'
                  ? ''
                  : `${delta >= 0 ? '+' : '−'}${formatPoints(delta)} points`}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Information({ snapshot, analysis }: { snapshot: Snapshot; analysis: Analysis }) {
  const missing = missingInfo(snapshot, analysis);
  const range = nextRevealRange(analysis);
  const unrecorded = analysis.level === 'quick' ? null : cardsMissing(snapshot);
  const { duplicate } = analysis.trace;
  return (
    <div className="space-y-5">
      <Block title="Known facts">
        <Bullets items={knownFacts(snapshot, analysis)} />
      </Block>
      <Block title="Assumptions">
        <Bullets items={assumptions(snapshot, analysis)} />
      </Block>
      {missing.length > 0 && (
        <details className="border-ink rounded-xl border-2 p-3">
          <summary className="cursor-pointer font-bold">What information am I missing?</summary>
          <dl className="mt-2 space-y-2">
            {missing.map((m) => (
              <div key={m.what}>
                <dt className="font-bold">{m.what}</dt>
                <dd>{m.why}</dd>
              </div>
            ))}
          </dl>
          {range.ifMatch !== null && range.ifOther !== null && (
            <p className="mt-3">
              One more revealed card would move the figure to {formatPercent(range.ifMatch)} if it
              matches this hand, or {formatPercent(range.ifOther)} if it does not.
            </p>
          )}
        </details>
      )}
      <Block title="Three kinds of answer">
        <dl className="space-y-1.5">
          {(Object.keys(CERTAINTY) as Certainty[]).map((k) => (
            <div key={k}>
              <dt className={`inline rounded px-1.5 font-bold ${CERTAINTY[k].className}`}>
                {CERTAINTY[k].label}
              </dt>{' '}
              <dd className="inline">{CERTAINTY[k].text}</dd>
            </div>
          ))}
        </dl>
      </Block>
      {analysis.certainty === 'conditional' && (
        <details className="border-ink rounded-xl border-2 p-3">
          <summary className="cursor-pointer font-bold">Why unrecorded cards average out</summary>
          <div className="mt-2">
            <HiddenCards
              unseen={duplicate.den}
              matching={duplicate.num}
              fixedDeck={unrecorded !== null && analysis.ignored === 0 ? snapshot.deckCount : null}
            />
          </div>
        </details>
      )}
    </div>
  );
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h4 className="mb-1 font-bold">{title}</h4>
    {children}
  </section>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-1 pl-5">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

function Players({
  snapshot,
  level,
  seat,
  onSeat,
}: {
  snapshot: Snapshot;
  level: Level;
  seat: number;
  onSeat: (seat: number) => void;
}) {
  // Everyone is compared on the same public information.
  const shared = level === 'quick' ? 'table' : level;
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[30rem] text-left tabular-nums" data-testid="players">
          <thead>
            <tr className="border-ink border-b-2 text-sm">
              <th className="py-1">Player</th>
              <th className="py-1">Hand</th>
              <th className="py-1">Matches left</th>
              <th className="py-1">Duplicate</th>
              <th className="py-1">Bust</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody>
            {snapshot.players.map((p, i) => {
              const a = analyze(snapshot, shared, i);
              const t = a?.trace;
              return (
                <tr
                  key={i}
                  className={`border-ink/15 border-b ${i === seat ? 'bg-mustard/40' : ''}`}
                >
                  <th scope="row" className="py-2 pl-1.5">
                    {p.name}
                  </th>
                  {t ? (
                    <>
                      <td className="py-2">
                        {setText(t.hand)}
                        {t.protected && (
                          <span className="block text-sm font-semibold">+ Second Chance</span>
                        )}
                      </td>
                      <td className="py-2">
                        {t.duplicate.num} of {t.outcomes}
                      </td>
                      <td className="py-2">{formatPercent(t.duplicate.num / t.outcomes)}</td>
                      <td className="py-2 font-bold">{formatPercent(t.probability)}</td>
                    </>
                  ) : (
                    <td className="py-2" colSpan={4}>
                      {p.faces.map(faceName).join(', ') || 'No cards'}: no next draw
                    </td>
                  )}
                  <td className="py-2 pr-1.5 text-right">
                    <button
                      className="btn px-2.5 py-0.5 text-sm"
                      aria-pressed={i === seat}
                      onClick={() => onSeat(i)}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        Each figure answers the same question: if the <em>very next</em> card went to this player,
        how likely is it to bust them? It is not the risk on their eventual turn, since other cards
        will be drawn first.
      </p>
    </div>
  );
}

const TABS = ['Derivation', 'Contributions', 'Information', 'Players', 'What if'] as const;
type Tab = (typeof TABS)[number];

interface Props {
  snapshot: Snapshot;
  level: Level;
  seat: number;
  onSeat: (seat: number) => void;
  onExperiment: (analysis: Analysis, name: string) => void;
  /** Omit where hypotheticals would be confusing, such as inside another one. */
  onSaveHypothetical?: (s: Snapshot, title: string) => void;
}

export function Results({
  snapshot,
  level,
  seat,
  onSeat,
  onExperiment,
  onSaveHypothetical,
}: Props) {
  const [tab, setTab] = useState<Tab>('Derivation');
  const player = snapshot.players[seat]!;
  const analysis = analyze(snapshot, level, seat);
  const past = analysis ? null : beforeBust(snapshot, seat);
  const pastAnalysis = past && analyze(past, level, seat);

  const panel = () => {
    if (tab === 'Players')
      return <Players snapshot={snapshot} level={level} seat={seat} onSeat={onSeat} />;
    const shown = analysis ?? pastAnalysis;
    if (!shown)
      return (
        <p>
          There is no next draw to calculate for {player.name}. Pick another player in the Players
          tab.
        </p>
      );
    const source = analysis ? snapshot : past!;
    switch (tab) {
      case 'Derivation':
        return (
          <div className="space-y-5">
            <p className="text-lg font-medium">{interpret(shown, player.name)}</p>
            <Ladder snapshot={source} seat={seat} level={level} />
            <Derivation trace={shown.trace} />
          </div>
        );
      case 'Contributions':
        return <Contributions trace={shown.trace} />;
      case 'Information':
        return <Information snapshot={source} analysis={shown} />;
      case 'What if':
        return (
          <WhatIf
            key={JSON.stringify([source, seat])}
            base={source}
            seat={seat}
            onSave={onSaveHypothetical}
          />
        );
    }
  };

  return (
    <section aria-label="Result" className="panel space-y-4 p-4 sm:p-5">
      {analysis ? (
        <Headline analysis={analysis} name={player.name} />
      ) : (
        <div className="bg-ink text-paper space-y-2 rounded-xl p-4" data-testid="no-draw">
          <h3 className="text-lg font-bold">{ineligibleReason(snapshot, seat)}</h3>
          {pastAnalysis && (
            <p>
              Just before the bust, the risk was{' '}
              <strong className="text-mustard">
                {pastAnalysis.trace.bust.num}/{pastAnalysis.trace.bust.den} ={' '}
                {formatPercent(pastAnalysis.trace.probability)}
              </strong>
              , assuming the duplicate was the last card revealed. The steps below use that moment.
            </p>
          )}
        </div>
      )}
      {analysis && (
        <button
          className="btn bg-mustard w-full"
          onClick={() => onExperiment(analysis, player.name)}
        >
          Test this by experiment
        </button>
      )}
      <div
        role="tablist"
        aria-label="Result details"
        className="border-ink flex flex-wrap border-b-3"
      >
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            aria-selected={t === tab}
            aria-controls="tab-panel"
            tabIndex={t === tab ? 0 : -1}
            onClick={() => setTab(t)}
            onKeyDown={(e) => {
              const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (!step) return;
              const next = TABS[(TABS.indexOf(t) + step + TABS.length) % TABS.length]!;
              setTab(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}
            className={`rounded-t-lg px-3 py-1.5 font-bold whitespace-nowrap ${t === tab ? 'bg-ink text-paper' : 'hover:bg-mustard/50'}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {panel()}
      </div>
    </section>
  );
}
