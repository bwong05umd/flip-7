import { useState } from 'react';
import type { Level } from '../../analysis/analyze';
import {
  addCard,
  cardOf,
  cautions,
  emptySnapshot,
  faceName,
  MAX_PLAYERS,
  numberOf,
  numbersIn,
  patchPlayer,
  remainingOf,
  removeCard,
  reshuffle,
  setCards,
  setPlayerCount,
  setStatus,
  unseenCount,
  validate,
  withArticle,
  type Pile,
  type Snapshot,
} from '../../analysis/scenario';
import { parseCards } from '../../analysis/textEntry';
import type { Face } from '../../engine/cards';
import type { PlayerStatus } from '../../engine/state';
import { CardFace } from '../cards/CardFace';
import { CardPicker } from './CardPicker';

const STATUSES: { value: PlayerStatus; label: string }[] = [
  { value: 'active', label: 'Still in' },
  { value: 'stayed', label: 'Stayed' },
  { value: 'frozen', label: 'Frozen' },
  { value: 'busted', label: 'Busted' },
];

interface Props {
  snapshot: Snapshot;
  level: Level;
  onChange: (next: Snapshot) => void;
}

/** Edits a snapshot. Changes that would make an impossible game are refused with the reason. */
export function SnapshotEditor({ snapshot, level, onChange }: Props) {
  const [selected, setSelected] = useState<Pile>({ player: 0 });
  const [error, setError] = useState<string | null>(null);

  // The chosen pile may not exist at this level or player count.
  const pile: Pile =
    level === 'quick' ||
    (typeof selected === 'string' ? level !== 'full' : selected.player >= snapshot.players.length)
      ? { player: 0 }
      : selected;
  const pileName =
    pile === 'discard'
      ? 'this round’s discards'
      : pile === 'previousRounds'
        ? 'earlier rounds'
        : snapshot.players[pile.player]!.name;
  const isSelected = (p: Pile): boolean =>
    typeof p === 'string' ? p === pile : typeof pile !== 'string' && p.player === pile.player;

  /** Returns whether the change was accepted. */
  const attempt = (next: Snapshot): boolean => {
    // A stale deck count should not block entering cards that were seen.
    const relaxed =
      next.deckCount !== null &&
      next.deckCount === snapshot.deckCount &&
      next.deckCount > unseenCount(next)
        ? { ...next, deckCount: null }
        : next;
    const [problem] = validate(relaxed);
    setError(problem ?? null);
    if (!problem) onChange(relaxed);
    return !problem;
  };

  const add = (face: Face) => {
    if (typeof pile !== 'string') {
      const p = snapshot.players[pile.player]!;
      const value = numberOf(face);
      if (p.status !== 'busted' && value !== null && numbersIn(p.faces).includes(value)) {
        setError(
          `${p.name} already has ${withArticle(value)}. A second one is a bust: set the status to Busted, then add it.`,
        );
        return;
      }
      if (face === 'action:freeze' && p.status === 'active') {
        attempt(setStatus(addCard(snapshot, pile, face), pile.player, 'frozen'));
        return;
      }
    }
    attempt(addCard(snapshot, pile, face));
  };

  const players = level === 'quick' ? snapshot.players.slice(0, 1) : snapshot.players;
  const warnings = level === 'quick' ? [] : cautions(snapshot);

  return (
    <div className="space-y-4">
      {level !== 'quick' && (
        <label className="flex items-center gap-3 font-bold">
          Players
          <select
            value={snapshot.players.length}
            onChange={(e) => attempt(setPlayerCount(snapshot, Number(e.target.value)))}
            className="border-ink rounded-lg border-2 bg-white px-2 py-1"
          >
            {Array.from({ length: MAX_PLAYERS }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="space-y-2">
        {players.map((p, i) => (
          <PileRow
            key={i}
            title={p.name}
            faces={p.faces}
            selected={isSelected({ player: i })}
            onSelect={() => setSelected({ player: i })}
            onRemove={(f) => attempt(removeCard(snapshot, { player: i }, f))}
            onClear={() => attempt(patchPlayer(snapshot, i, { faces: [], status: 'active' }))}
          >
            {level !== 'quick' && i > 0 && (
              <input
                aria-label={`Name of player ${i + 1}`}
                value={p.name}
                maxLength={16}
                onChange={(e) => onChange(patchPlayer(snapshot, i, { name: e.target.value }))}
                onBlur={() =>
                  p.name.trim() || onChange(patchPlayer(snapshot, i, { name: `Player ${i + 1}` }))
                }
                className="border-ink/50 w-24 rounded-md border-2 bg-white px-1.5 text-sm font-semibold"
              />
            )}
            {level !== 'quick' && (
              <select
                aria-label={`${p.name}: status`}
                value={p.status}
                onChange={(e) => attempt(setStatus(snapshot, i, e.target.value as PlayerStatus))}
                className="border-ink/50 rounded-md border-2 bg-white px-1 text-sm font-semibold"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </PileRow>
        ))}
        {level === 'full' &&
          (['discard', 'previousRounds'] as const).map((key) => (
            <PileRow
              key={key}
              title={key === 'discard' ? 'Discarded this round' : 'Earlier rounds'}
              faces={snapshot[key]}
              selected={isSelected(key)}
              onSelect={() => setSelected(key)}
              onRemove={(f) => attempt(removeCard(snapshot, key, f))}
              onClear={() => attempt(setCards(snapshot, key, []))}
            />
          ))}
      </div>

      <div className="border-ink rounded-xl border-3 bg-white p-3">
        <p className="mb-2 font-bold">
          Tap to add to <span className="bg-mustard rounded px-1.5">{pileName}</span>
        </p>
        <CardPicker target={pileName} remaining={(f) => remainingOf(snapshot, f)} onPick={add} />
        <QuickText
          key={pileName}
          label={`Or type cards for ${pileName}`}
          onSubmit={(faces) => attempt(setCards(snapshot, pile, faces))}
        />
        {error && (
          <p
            role="alert"
            className="border-tomato mt-3 rounded-lg border-2 bg-[#ffe9e4] px-3 py-2 font-semibold"
          >
            {error}
          </p>
        )}
      </div>

      {warnings.map((w) => (
        <p
          key={w}
          className="border-ink/40 bg-mustard/30 rounded-lg border-2 px-3 py-1.5 text-sm font-semibold"
        >
          {w}
        </p>
      ))}

      {level !== 'quick' && (
        <details>
          <summary className="cursor-pointer font-bold">How complete is this record?</summary>
          <div className="mt-3 space-y-4">
            <RecordOptions snapshot={snapshot} onChange={attempt} />
            <label className="block">
              <span className="block font-bold">Cards left in the deck, if counted</span>
              <input
                type="number"
                min={1}
                max={unseenCount(snapshot)}
                value={snapshot.deckCount ?? ''}
                placeholder={`at most ${unseenCount(snapshot)}`}
                onChange={(e) =>
                  attempt({
                    ...snapshot,
                    deckCount: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="border-ink mt-1 w-40 rounded-lg border-2 bg-white px-2 py-1"
              />
            </label>
            {level === 'full' && (
              <div>
                <button
                  type="button"
                  className="btn"
                  disabled={snapshot.discard.length + snapshot.previousRounds.length === 0}
                  onClick={() => attempt(reshuffle(snapshot))}
                >
                  Discards were reshuffled
                </button>
                <p className="mt-1.5 text-sm">
                  Returns the discards above to the deck. Cards in front of players stay out.
                </p>
              </div>
            )}
          </div>
        </details>
      )}
      <button
        type="button"
        className="btn w-full"
        onClick={() => {
          setError(null);
          onChange(emptySnapshot(snapshot.players.length));
        }}
      >
        Reset all cards
      </button>
    </div>
  );
}

export function RecordOptions({
  snapshot,
  onChange,
}: {
  snapshot: Snapshot;
  onChange: (s: Snapshot) => void;
}) {
  const options = [
    { value: 'complete', label: 'Everything revealed since the last shuffle is entered' },
    { value: 'random', label: 'Some cards may be missing, in no particular pattern' },
    { value: 'selective', label: 'Some are missing, and I may remember certain cards better' },
  ] as const;
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 font-bold">What did you record?</legend>
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-start gap-2">
          <input
            type="radio"
            name="record"
            className="accent-ink mt-1 size-4 shrink-0"
            checked={snapshot.record === o.value}
            onChange={() => onChange({ ...snapshot, record: o.value })}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

interface RowProps {
  title: string;
  faces: readonly Face[];
  selected: boolean;
  onSelect: () => void;
  onRemove: (face: Face) => void;
  onClear: () => void;
  children?: React.ReactNode;
}

function PileRow({ title, faces, selected, onSelect, onRemove, onClear, children }: RowProps) {
  return (
    <section
      aria-label={title}
      className={`border-ink rounded-xl border-3 p-2.5 ${selected ? 'bg-mustard/40' : 'bg-white'}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={selected}
          onClick={onSelect}
          className="font-bold underline-offset-4 hover:underline"
        >
          {title}
        </button>
        {children}
        {faces.length > 0 && (
          <button
            type="button"
            className="ml-auto text-sm font-bold underline underline-offset-4"
            aria-label={`Clear ${title}`}
            onClick={onClear}
          >
            Clear
          </button>
        )}
      </div>
      <div className="mt-2 flex min-h-12 flex-wrap items-center gap-1">
        {faces.map((face, i) => (
          <button
            key={i}
            type="button"
            title="Remove"
            aria-label={`Remove ${faceName(face)} from ${title}`}
            onClick={() => onRemove(face)}
            className="w-8 transition-opacity hover:opacity-50"
          >
            <CardFace card={cardOf(face)} compact />
          </button>
        ))}
        {faces.length === 0 && (
          <button
            type="button"
            className="text-ink-soft font-semibold"
            onClick={onSelect}
            tabIndex={-1}
          >
            No cards
          </button>
        )}
      </div>
    </section>
  );
}

function QuickText({ label, onSubmit }: { label: string; onSubmit: (faces: Face[]) => boolean }) {
  const [text, setText] = useState('');
  const [unknown, setUnknown] = useState<string[]>([]);
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = parseCards(text);
        setUnknown(parsed.unknown);
        if (parsed.unknown.length === 0 && onSubmit(parsed.faces)) setText('');
      }}
    >
      <label className="block text-sm font-bold">
        {label}
        <span className="mt-1 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="3, 7, 12, +4, x2, sc"
            autoComplete="off"
            className="border-ink placeholder:text-ink-soft min-w-0 flex-1 rounded-lg border-2 px-2 py-1 text-base font-medium"
          />
          <button className="btn px-3 py-1" disabled={!text.trim()}>
            Set
          </button>
        </span>
      </label>
      {unknown.length > 0 && (
        <p role="alert" className="mt-1.5 text-sm font-semibold">
          Not a card: {unknown.join(', ')}. Use 0–12, +2 to +10, x2, freeze, f3 or sc.
        </p>
      )}
    </form>
  );
}
