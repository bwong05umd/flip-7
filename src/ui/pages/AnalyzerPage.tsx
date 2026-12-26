import { useMemo, useState } from 'react';
import { analyze, LEVELS, type Analysis, type Level } from '../../analysis/analyze';
import { replay, snapshotOf, timeline } from '../../analysis/replay';
import type { Snapshot } from '../../analysis/scenario';
import { currentSnapshot, type Scenario } from '../../analysis/storage';
import { formatPercent } from '../../session/format';
import { ReplayEditor } from '../analyzer/ReplayEditor';
import { LEVEL_NAMES, Results } from '../analyzer/Results';
import { SavedDialog, SaveDialog } from '../analyzer/SavedDialog';
import { SnapshotEditor } from '../analyzer/SnapshotEditor';
import { newScenario, type Analyzer } from '../analyzer/useAnalyzer';
import { Choice } from '../Choice';

const LEVEL_HINTS: Record<Level, string> = {
  quick: 'Just your own hand. The rest of the deck is assumed.',
  table: 'Your hand plus every card face up in front of others.',
  full: 'Everything you remember, including discards, earlier rounds and reshuffles.',
};

interface Props {
  analyzer: Analyzer;
  onExperiment: (title: string, analysis: Analysis) => void;
}

export function AnalyzerPage({ analyzer, onExperiment }: Props) {
  const { scenario, cursor, change, undo, past, saved, store, open } = analyzer;
  const { snapshot, events, level } = scenario;
  const [dialog, setDialog] = useState<'save' | 'saved' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [inspecting, setSeat] = useState(0);
  const [moment, setMoment] = useState<'before' | 'after'>('after');
  const seat = level === 'quick' || inspecting >= snapshot.players.length ? 0 : inspecting;

  const history = useMemo(() => {
    if (!events) return null;
    const states = replay(
      snapshot.players.map((p) => p.name),
      events,
    );
    return { states, points: timeline(states, seat, snapshot.record) };
  }, [events, snapshot.players, snapshot.record, seat]);

  const event = events && cursor > 0 ? events[cursor - 1]! : null;
  const index = event && moment === 'before' ? cursor - 1 : cursor;
  const shown = history ? snapshotOf(history.states[index]!, snapshot.record) : snapshot;
  const analysis = analyze(shown, level, seat);
  const bustedNow =
    history !== null &&
    event !== null &&
    history.states[cursor]!.players[seat]!.status === 'busted' &&
    history.states[cursor - 1]!.players[seat]!.status === 'active';

  const save = (s: Scenario) => {
    const exists = saved.some((x) => x.id === s.id);
    store(exists ? saved.map((x) => (x.id === s.id ? s : x)) : [s, ...saved]);
    setDialog(null);
    setMessage(`Saved “${s.title}”.`);
  };
  const saveHypothetical = (s: Snapshot, title: string) =>
    save(newScenario({ kind: 'hypothetical', title, level: 'full', snapshot: s }));

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl leading-tight sm:text-3xl">Hand Analyzer</h1>
          <p className="font-medium">
            {scenario.title ? (
              <>
                {scenario.kind === 'hypothetical' && 'Hypothetical: '}
                <strong>{scenario.title}</strong>
              </>
            ) : (
              'Enter the cards from a real game. The odds update as you tap.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn px-3 py-1.5" disabled={past.length === 0} onClick={undo}>
            Undo
          </button>
          <button
            className="btn px-3 py-1.5"
            onClick={() => {
              open(newScenario({ level }));
              setMessage(null);
            }}
          >
            New
          </button>
          <button className="btn px-3 py-1.5" onClick={() => setDialog('save')}>
            Save
          </button>
          <button className="btn px-3 py-1.5" onClick={() => setDialog('saved')}>
            Saved ({saved.length})
          </button>
        </div>
      </div>
      {(message || analyzer.storageFailed) && (
        <p role="status" className="font-semibold">
          {analyzer.storageFailed
            ? 'This browser refused to store the scenario. Export it as JSON to keep it.'
            : message}
        </p>
      )}

      <div className="grid items-start gap-4 *:min-w-0 lg:grid-cols-[1fr_1.1fr]">
        <section aria-label="Cards" className="panel space-y-4 p-4 sm:p-5">
          <Choice<Level>
            legend="How much do you know?"
            name="level"
            value={level}
            options={LEVELS.map((l) => ({ value: l, label: LEVEL_NAMES[l] }))}
            // The simpler levels read final hands, so leaving the full level closes the event list.
            onChange={(l) =>
              change({
                level: l,
                ...(l !== 'full' && events
                  ? { snapshot: currentSnapshot(scenario), events: null }
                  : {}),
              })
            }
            hint={LEVEL_HINTS[level]}
          />
          {level === 'full' && (
            <Choice<'hands' | 'events'>
              legend="What do you remember?"
              name="entry"
              value={events ? 'events' : 'hands'}
              options={[
                { value: 'hands', label: 'Final hands' },
                { value: 'events', label: 'Every draw' },
              ]}
              onChange={(v) =>
                v === 'events'
                  ? change({ events: [] }, 0)
                  : change({ events: null, snapshot: currentSnapshot(scenario) }, 0)
              }
              hint={
                events
                  ? 'Record events in order to see the risk over time.'
                  : 'No order is assumed.'
              }
            />
          )}
          {events && history ? (
            <ReplayEditor
              snapshot={snapshot}
              events={events}
              states={history.states}
              points={history.points}
              seat={seat}
              cursor={cursor}
              onCursor={analyzer.setCursor}
              onEvents={(next, at) => change({ events: next }, at)}
              onSnapshot={(s) => change({ snapshot: s })}
            />
          ) : (
            <SnapshotEditor
              snapshot={snapshot}
              level={level}
              onChange={(s) => change({ snapshot: s })}
            />
          )}
        </section>

        <div className="space-y-4">
          {event && (
            <div className="panel space-y-3 p-4">
              <Choice<'before' | 'after'>
                legend={`Show the moment around event ${cursor}`}
                name="moment"
                value={moment}
                options={[
                  { value: 'before', label: 'Just before' },
                  { value: 'after', label: 'Just after' },
                ]}
                onChange={setMoment}
              />
              {bustedNow && (
                <p>
                  <strong>
                    The risk before this card was{' '}
                    {formatPercent(history!.points[cursor - 1]!.analysis?.trace.probability ?? 0)}.
                  </strong>{' '}
                  Seeing it happen does not make it 100% in hindsight. The probability describes
                  what could be known before the draw.
                </p>
              )}
            </div>
          )}
          <Results
            snapshot={shown}
            level={level}
            seat={seat}
            onSeat={(i) => {
              setSeat(i);
              // Other players only exist from the table level up.
              if (level === 'quick') change({ level: 'table' });
            }}
            onExperiment={(a, name) =>
              onExperiment(scenario.title || `${name === 'You' ? 'Your' : `${name}’s`} hand`, a)
            }
            onSaveHypothetical={saveHypothetical}
          />
        </div>
      </div>

      {/* Small screens: the answer stays visible while entering cards. */}
      <div
        className="border-ink bg-ink text-paper sticky bottom-2 z-20 flex items-center justify-between rounded-xl border-3 px-4 py-2 lg:hidden"
        aria-hidden
      >
        <span className="font-bold">
          {analysis ? `${analysis.trace.bust.num}/${analysis.trace.bust.den} bust` : 'No next draw'}
        </span>
        {analysis && (
          <span className="font-display text-mustard text-2xl">
            {formatPercent(analysis.trace.probability)}
          </span>
        )}
      </div>

      {dialog === 'save' && (
        <SaveDialog
          scenario={scenario}
          onClose={() => setDialog(null)}
          onSave={(s) => {
            save(s);
            open(s);
          }}
        />
      )}
      {dialog === 'saved' && (
        <SavedDialog
          scenarios={saved}
          onChange={store}
          onClose={() => setDialog(null)}
          onOpen={(s) => {
            open(s);
            setSeat(0);
            setDialog(null);
            setMessage(null);
          }}
        />
      )}
    </div>
  );
}
