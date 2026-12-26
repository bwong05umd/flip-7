import { useState } from 'react';
import {
  describe,
  giveOptions,
  outcome,
  replay,
  ReplayError,
  roundIsOver,
  type ReplayEvent,
  type ReplayState,
  type TimelinePoint,
} from '../../analysis/replay';
import { copiesOf, faceName, SECOND_CHANCE, type Snapshot } from '../../analysis/scenario';
import type { Face } from '../../engine/cards';
import { formatPercent } from '../../session/format';
import { CardPicker } from './CardPicker';
import { RecordOptions } from './SnapshotEditor';
import { Timeline } from './Timeline';

interface Props {
  snapshot: Snapshot;
  events: readonly ReplayEvent[];
  states: readonly ReplayState[];
  points: readonly TimelinePoint[];
  seat: number;
  cursor: number;
  onCursor: (index: number) => void;
  onEvents: (events: ReplayEvent[], cursor: number) => void;
  onSnapshot: (s: Snapshot) => void;
}

/** Records what happened, in order. New events go in after the selected one. */
export function ReplayEditor({
  snapshot,
  events,
  states,
  points,
  seat,
  cursor,
  onCursor,
  onEvents,
  onSnapshot,
}: Props) {
  const [chosen, setChosen] = useState(0);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const names = snapshot.players.map((p) => p.name);
  const labels = events.map((e) => describe(e, names));
  const state = states[cursor]!;
  const event = cursor > 0 ? events[cursor - 1]! : null;
  const base = replacing ? states[cursor - 1]! : state;
  const held = state.held[0];
  const over = roundIsOver(state);
  const active = state.players.flatMap((p, i) => (p.status === 'active' ? [i] : []));
  const player = active.includes(chosen) ? chosen : (active[0] ?? 0);
  const who = replacing && event?.type === 'draw' ? event.player : player;

  const commit = (next: ReplayEvent[], at: number) => {
    try {
      replay(names, next);
    } catch (e) {
      if (!(e instanceof ReplayError)) throw e;
      setError(e.message);
      return;
    }
    setError(null);
    setReplacing(false);
    onEvents(next, at);
  };
  const insert = (...added: ReplayEvent[]) =>
    commit([...events.slice(0, cursor), ...added, ...events.slice(cursor)], cursor + added.length);
  const pick = (face: Face) => {
    const draw: ReplayEvent = { type: 'draw', player: who, face };
    if (replacing)
      commit(
        events.map((e, i) => (i === cursor - 1 ? draw : e)),
        cursor,
      );
    else {
      insert(draw);
      // Move to the next player, as at a real table.
      const order = [...active.filter((i) => i > player), ...active.filter((i) => i < player)];
      if (order.length > 0 && !face.startsWith('action:')) setChosen(order[0]!);
    }
  };
  const seen = [...base.players.flatMap((p) => p.faces), ...base.discard, ...base.previousRounds];
  const remaining = (face: Face): number => copiesOf(face) - seen.filter((f) => f === face).length;
  const stayers = active.filter((i) => state.players[i]!.faces.length > 0);

  return (
    <div className="space-y-4">
      {events.length > 0 && (
        <Timeline
          points={points}
          states={states}
          labels={labels}
          seat={seat}
          cursor={cursor}
          onCursor={(i) => {
            setReplacing(false);
            onCursor(i);
          }}
        />
      )}

      <div className="border-ink space-y-3 rounded-xl border-3 bg-white p-3">
        {held && !replacing ? (
          <Give
            held={held}
            state={state}
            names={names}
            onGive={(to) => insert({ type: 'give', from: held.player, face: held.face, to })}
          />
        ) : null}
        {over && !replacing ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-bold">The round is over.</p>
            <button
              className="btn bg-mustard px-3 py-1.5"
              onClick={() => insert({ type: 'endRound' })}
            >
              Start next round
            </button>
          </div>
        ) : (
          <>
            {!replacing && (
              <div
                role="group"
                aria-label="Who drew?"
                className="flex flex-wrap items-center gap-2"
              >
                <span className="font-bold">Who drew?</span>
                {active.map((i) => (
                  <button
                    key={i}
                    className={`btn px-3 py-1 text-sm ${i === player ? 'bg-ink text-paper' : ''}`}
                    aria-pressed={i === player}
                    onClick={() => setChosen(i)}
                  >
                    {names[i]}
                  </button>
                ))}
              </div>
            )}
            <p className="font-bold">
              {replacing
                ? `Pick the card ${who === 0 ? 'you' : names[who]} really drew`
                : `Tap the card ${who === 0 ? 'you' : names[who]} drew`}
            </p>
            <CardPicker target={names[who]!} remaining={remaining} onPick={pick} />
            {!replacing && (
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn px-3 py-1.5 text-sm"
                  disabled={!stayers.includes(player)}
                  onClick={() => insert({ type: 'stay', player })}
                >
                  {names[player]} stayed
                </button>
                <button
                  className="btn px-3 py-1.5 text-sm"
                  disabled={stayers.length === 0 || stayers.length !== active.length}
                  onClick={() =>
                    insert(...stayers.map((i): ReplayEvent => ({ type: 'stay', player: i })), {
                      type: 'endRound',
                    })
                  }
                >
                  Everyone left stayed, next round
                </button>
              </div>
            )}
          </>
        )}
        <button
          className="btn px-3 py-1.5 text-sm"
          disabled={replacing || state.discard.length + state.previousRounds.length === 0}
          onClick={() => insert({ type: 'reshuffle' })}
        >
          Discards were reshuffled
        </button>
        {error && (
          <p
            role="alert"
            className="border-tomato rounded-lg border-2 bg-[#ffe9e4] px-3 py-2 font-semibold"
          >
            {error}
          </p>
        )}
      </div>

      {event && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Edit selected event"
        >
          <span className="font-bold">Event {cursor}:</span>
          {event.type === 'draw' && (
            <button
              className="btn px-3 py-1 text-sm"
              aria-pressed={replacing}
              onClick={() => setReplacing(!replacing)}
            >
              {replacing ? 'Keep this card' : 'Change card'}
            </button>
          )}
          <button
            className="btn px-3 py-1 text-sm"
            onClick={() =>
              commit(
                events.filter((_, i) => i !== cursor - 1),
                cursor - 1,
              )
            }
          >
            Delete
          </button>
          {cursor < events.length && <span className="text-sm">New events go after this one.</span>}
        </div>
      )}

      {events.length === 0 ? (
        <p>
          Record each card as it was drawn. If you only remember the final hands, switch to “Final
          hands” instead of guessing an order.
        </p>
      ) : (
        <ol
          className="border-ink max-h-72 overflow-y-auto rounded-xl border-2"
          aria-label="Events"
          data-testid="events"
        >
          {events.map((e, i) => {
            const before = points[i]!.analysis;
            const after = points[i + 1]!.analysis;
            const result = outcome(states[i]!, states[i + 1]!, e);
            return (
              <li key={i}>
                <button
                  aria-current={cursor === i + 1}
                  onClick={() => {
                    setReplacing(false);
                    onCursor(i + 1);
                  }}
                  className="aria-[current=true]:bg-mustard hover:bg-mustard/40 flex w-full items-baseline gap-2 px-3 py-1 text-left"
                >
                  <span className="w-7 shrink-0 text-sm tabular-nums">{i + 1}</span>
                  <span
                    className={e.type === 'endRound' || e.type === 'reshuffle' ? 'font-bold' : ''}
                  >
                    {labels[i]}
                    {result && <strong> → {result}</strong>}
                  </span>
                  <span className="ml-auto text-sm font-semibold tabular-nums">
                    {after
                      ? formatPercent(after.trace.probability)
                      : before && result === 'Bust'
                        ? `was ${formatPercent(before.trace.probability)}`
                        : 'out'}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      <details>
        <summary className="cursor-pointer font-bold">How complete is this record?</summary>
        <div className="mt-3 space-y-2">
          <RecordOptions snapshot={snapshot} onChange={onSnapshot} />
          {state.gap > 0 && (
            <p className="text-sm font-semibold">
              {state.gap} cards were unaccounted for at the last reshuffle, so this record cannot be
              complete. The result stays conditional.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}

function Give({
  held,
  state,
  names,
  onGive,
}: {
  held: { player: number; face: Face };
  state: ReplayState;
  names: string[];
  onGive: (to: number | null) => void;
}) {
  const options = giveOptions(state, held.player, held.face);
  const name = faceName(held.face);
  return (
    <div role="group" aria-label={`Who got ${name}?`} className="bg-mustard/40 rounded-lg p-2.5">
      <p className="mb-2 font-bold">
        {names[held.player]} drew {name}. Who got it?
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((i) => (
          <button key={i} className="btn px-3 py-1 text-sm" onClick={() => onGive(i)}>
            {i === held.player ? `${names[i]} (self)` : names[i]}
          </button>
        ))}
        {options.length === 0 && held.face === SECOND_CHANCE && (
          <button className="btn px-3 py-1 text-sm" onClick={() => onGive(null)}>
            Nobody could take it: discard
          </button>
        )}
      </div>
      <p className="mt-2 text-sm">
        Drawn during a Flip Three? Record the remaining cards first, then answer.
      </p>
    </div>
  );
}
