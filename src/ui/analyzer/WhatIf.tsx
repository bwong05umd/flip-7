import { useState } from 'react';
import { analyze, explainChange, whatIfPresets } from '../../analysis/analyze';
import { validate, type Snapshot } from '../../analysis/scenario';
import { formatPercent, formatPoints } from '../../session/format';
import type { Trace } from '../../probability/trace';
import { Frac, setText } from '../math/Frac';
import { SnapshotEditor } from './SnapshotEditor';

interface Props {
  base: Snapshot;
  seat: number;
  onSave?: (s: Snapshot, title: string) => void;
}

/** Works on a copy. The recorded scenario is never touched. */
export function WhatIf({ base, seat, onSave }: Props) {
  const [change, setChange] = useState<{ label: string; snapshot: Snapshot } | null>(null);
  const presets = whatIfPresets(base, seat);
  const before = analyze(base, 'full', seat)!.trace;
  const changed = change?.snapshot ?? base;
  const after = analyze(changed, 'full', seat)?.trace ?? null;
  const delta = after ? after.probability - before.probability : 0;

  return (
    <div className="space-y-4">
      <p>Change one thing about this moment. Both sides count every card you entered.</p>
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => {
          const next = p.apply?.(base);
          const possible = next !== undefined && validate(next).length === 0;
          return (
            <button
              key={p.label}
              className={`btn px-3 py-1.5 text-sm ${change?.label === p.label ? 'bg-mustard' : ''}`}
              disabled={!possible}
              aria-pressed={change?.label === p.label}
              onClick={() => possible && setChange({ label: p.label, snapshot: next })}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3" data-testid="what-if">
        <Side title="As recorded" trace={before} />
        {after ? (
          <Side title={change?.label ?? 'Pick a change'} trace={after} hypothetical />
        ) : (
          <p className="border-ink rounded-xl border-3 border-dashed p-3 font-semibold">
            With this change the player has no next draw.
          </p>
        )}
      </div>

      {change && after && (
        <div aria-live="polite">
          <p className="text-lg font-bold">
            {formatPoints(delta) === '0.0'
              ? 'No visible change'
              : `${delta > 0 ? 'Up' : 'Down'} ${formatPoints(delta)} percentage points`}
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {explainChange(before, after).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {change && (
        <div className="flex flex-wrap gap-3">
          <button className="btn px-3 py-1.5" onClick={() => setChange(null)}>
            Back to recorded
          </button>
          {onSave && (
            <button
              className="btn px-3 py-1.5"
              onClick={() => onSave(change.snapshot, `What if: ${change.label}`)}
            >
              Save as hypothetical
            </button>
          )}
        </div>
      )}

      <details className="border-ink rounded-xl border-2 p-3">
        <summary className="cursor-pointer font-bold">Make your own change</summary>
        <div className="mt-3">
          <SnapshotEditor
            snapshot={changed}
            level="full"
            onChange={(snapshot) => setChange({ label: 'Your change', snapshot })}
          />
        </div>
      </details>
    </div>
  );
}

function Side({
  title,
  trace,
  hypothetical,
}: {
  title: string;
  trace: Trace;
  hypothetical?: boolean;
}) {
  return (
    <div
      className={`border-ink rounded-xl border-3 p-3 ${hypothetical ? 'border-dashed' : 'bg-white'}`}
    >
      <h4 className="text-sm font-bold">{title}</h4>
      <p className="font-display mt-1 text-2xl tabular-nums sm:text-3xl">
        {formatPercent(trace.probability)}
      </p>
      <p className="mt-1 text-lg font-bold">
        <Frac {...trace.bust} />
      </p>
      <p className="mt-1 text-sm">
        H = {setText(trace.hand)}
        {trace.protected && ' with Second Chance'}
      </p>
    </div>
  );
}
