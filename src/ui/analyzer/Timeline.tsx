import { useState } from 'react';
import type { ReplayState, TimelinePoint } from '../../analysis/replay';
import { formatPercent } from '../../session/format';

interface Props {
  points: readonly TimelinePoint[];
  states: readonly ReplayState[];
  labels: readonly string[];
  seat: number;
  cursor: number;
  onCursor: (index: number) => void;
}

const W = 600;
const H = 190;
const PAD = { left: 42, right: 14, top: 22, bottom: 24 };

/** One player's risk after each event. A cross marks a bust, at the risk just before it. */
export function Timeline({ points, states, labels, seat, cursor, onCursor }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const last = Math.max(1, points.length - 1);
  const p = (i: number): number | null => points[i]?.analysis?.trace.probability ?? null;
  const top = Math.max(0.2, Math.ceil(Math.max(...points.map((_, i) => p(i) ?? 0)) * 10) / 10);
  const x = (i: number): number => PAD.left + (i / last) * (W - PAD.left - PAD.right);
  const y = (v: number): number => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom);

  // Steps, because the risk holds still between events. Gaps are times out of the round.
  let path = '';
  for (let i = 0; i < points.length; i++) {
    const v = p(i);
    if (v === null) continue;
    path += i > 0 && p(i - 1) !== null ? `H${x(i)}V${y(v)}` : `M${x(i)} ${y(v)}`;
  }
  const busts = states.flatMap((s, i) =>
    i > 0 &&
    s.players[seat]!.status === 'busted' &&
    states[i - 1]!.players[seat]!.status === 'active'
      ? [i]
      : [],
  );
  const rounds = states.flatMap((s, i) =>
    i > 0 && s.round > states[i - 1]!.round ? [{ i, round: s.round }] : [],
  );
  const shown = hover ?? cursor;
  const value = p(shown);
  const at = (clientX: number, box: DOMRect): number => {
    const vx = ((clientX - box.left) / box.width) * W;
    return Math.max(
      0,
      Math.min(
        points.length - 1,
        Math.round(((vx - PAD.left) / (W - PAD.left - PAD.right)) * last),
      ),
    );
  };

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full cursor-pointer touch-pan-y max-sm:[&_text]:text-[19px]"
        role="img"
        aria-label="Bust probability after each event. The event list holds the same values."
        onPointerMove={(e) => setHover(at(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => onCursor(at(e.clientX, e.currentTarget.getBoundingClientRect()))}
      >
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(v)}
              y2={y(v)}
              stroke="#17223b"
              opacity={v === 0 ? 0.6 : 0.15}
            />
            <text
              x={PAD.left - 6}
              y={y(v)}
              textAnchor="end"
              dominantBaseline="central"
              fontSize="13"
              fill="#17223b"
            >
              {Math.round(v * 100)}%
            </text>
          </g>
        ))}
        {rounds.map((r) => (
          <g key={r.i}>
            <line
              x1={x(r.i)}
              x2={x(r.i)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="#17223b"
              opacity="0.35"
              strokeDasharray="3 4"
            />
            {rounds.length < 14 && (
              <text x={x(r.i) + 3} y={PAD.top - 8} fontSize="12" fontWeight="600" fill="#17223b">
                R{r.round}
              </text>
            )}
          </g>
        ))}
        <line
          x1={x(shown)}
          x2={x(shown)}
          y1={PAD.top}
          y2={H - PAD.bottom}
          stroke="#17223b"
          strokeWidth="1.5"
        />
        <path d={path} fill="none" stroke="#e8432e" strokeWidth="2.500" strokeLinejoin="round" />
        {points.length < 40 &&
          points.map((_, i) => {
            const v = p(i);
            return (
              v !== null && (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r="4"
                  fill="#e8432e"
                  stroke="#fffdf6"
                  strokeWidth="2"
                />
              )
            );
          })}
        {busts.map((i) => (
          <path
            key={i}
            d={`M${x(i) - 5} ${y(p(i - 1)!) - 5}l10 10m0 -10l-10 10`}
            stroke="#17223b"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
        {value !== null && (
          <circle
            cx={x(shown)}
            cy={y(value)}
            r="6"
            fill="#17223b"
            stroke="#fffdf6"
            strokeWidth="2"
          />
        )}
        <text x={W / 2} y={H - 5} textAnchor="middle" fontSize="13" fill="#17223b">
          Events in order{busts.length > 0 ? ' (✕ = bust)' : ''}
        </text>
      </svg>
      <figcaption className="min-h-12 text-sm font-semibold">
        {shown === 0 ? 'Start' : `${shown}. ${labels[shown - 1]}`}:{' '}
        {value === null ? 'out of the round' : `risk ${formatPercent(value)}`}
      </figcaption>
      <input
        type="range"
        min={0}
        max={points.length - 1}
        value={cursor}
        aria-label="Selected event"
        aria-valuetext={cursor === 0 ? 'Start' : `${cursor}: ${labels[cursor - 1]}`}
        onChange={(e) => onCursor(Number(e.target.value))}
        className="accent-ink w-full"
      />
    </figure>
  );
}
