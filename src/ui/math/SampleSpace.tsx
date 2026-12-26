import { useState } from 'react';
import { copiesOf } from '../../analysis/scenario';
import { ACTION_KINDS, MODIFIER_VALUES, NUMBER_VALUES, type Face } from '../../engine/cards';
import type { RemainingCounts } from '../../probability/bust';

interface Props {
  remaining: RemainingCounts;
  /** Numbers in the hand. */
  hand: readonly number[];
  isProtected?: boolean;
}

interface Column {
  label: string;
  name: string;
  total: number;
  left: number;
  matches: boolean;
}

/**
 * The whole deck, one block per card, stacked by value: the multiset drawn as a histogram.
 * Filled blocks are the sample space; hollow ones have been seen.
 */
export function SampleSpace({ remaining, hand, isProtected }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const sum = (faces: Face[], of: (f: Face) => number) => faces.reduce((n, f) => n + of(f), 0);
  const group = (label: string, name: string, faces: Face[], matches = false): Column => ({
    label,
    name,
    total: sum(faces, copiesOf),
    left: sum(faces, (f) => remaining.get(f) ?? 0),
    matches,
  });
  const columns = [
    ...NUMBER_VALUES.map((v) => group(String(v), `Number ${v}`, [`number:${v}`], hand.includes(v))),
    group(
      '+/×',
      'Modifiers',
      MODIFIER_VALUES.map((v): Face => `modifier:${v}`),
    ),
    group(
      'Act',
      'Action cards',
      ACTION_KINDS.map((v): Face => `action:${v}`),
    ),
  ];
  const shown = active === null ? null : columns[active]!;
  const hit = isProtected ? 'bg-mustard' : 'bg-tomato';

  return (
    <figure className="text-ink">
      <div className="flex items-end gap-[3px] sm:gap-1.5" onPointerLeave={() => setActive(null)}>
        {columns.map((c, i) => (
          <div
            key={c.label}
            role="img"
            aria-label={`${c.name}: ${c.left} of ${c.total} left${c.matches ? ', matches the hand' : ''}`}
            onPointerEnter={() => setActive(i)}
            className={`flex h-full flex-1 flex-col justify-end rounded-md pt-1 ${active === i ? 'bg-ink/10' : ''}`}
          >
            <div className="flex flex-col-reverse gap-[2px] px-px">
              {Array.from({ length: c.total }, (_, k) => (
                <span
                  key={k}
                  className={`h-2 rounded-[3px] border-[1.5px] transition-colors duration-200 sm:h-3 ${
                    k >= c.left
                      ? 'border-ink/35 border-dashed'
                      : `border-ink ${c.matches ? hit : 'bg-[#69b8c1]'}`
                  }`}
                />
              ))}
            </div>
            <span
              className={`mt-1 text-center text-[0.68rem] leading-tight font-bold sm:text-sm ${c.matches ? 'bg-ink text-paper rounded' : ''}`}
              aria-hidden
            >
              {c.label}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex min-h-6 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {shown ? (
          <strong>
            {shown.name}: {shown.total} − {shown.total - shown.left} seen = {shown.left} left
          </strong>
        ) : (
          <>
            <Key className={`${hit} border-ink`}>
              {isProtected ? 'Duplicate, absorbed' : 'Would bust'}
            </Key>
            <Key className="border-ink bg-[#69b8c1]">Safe</Key>
            <Key className="border-ink/50 border-dashed">Already seen</Key>
          </>
        )}
      </figcaption>
    </figure>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5 font-semibold">
      <span className={`h-3 w-4 rounded-[3px] border-[1.5px] ${className}`} aria-hidden />
      {children}
    </span>
  );
}
