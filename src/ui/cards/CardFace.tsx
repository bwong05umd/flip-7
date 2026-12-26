import { memo, type ReactNode } from 'react';
import {
  ACTION_NAMES,
  copiesOfNumber,
  type ActionKind,
  type Card,
  type ModifierValue,
  type NumberValue,
} from '../../engine/cards';

const INK = '#17223b';
const PAPER = '#fffdf6';

const NUMBER_COLORS: Record<NumberValue, string> = {
  0: '#8b93a7',
  1: '#c9a36a',
  2: '#f7b500',
  3: '#e85d9a',
  4: '#2fa8a0',
  5: '#5aa845',
  6: '#a05bc4',
  7: '#e8432e',
  8: '#8fb52c',
  9: '#f07f1e',
  10: '#c8324f',
  11: '#2f7fd6',
  12: '#3a4fa8',
};

interface FaceProps {
  /** Small cards drop fine detail in favour of a larger symbol. */
  compact?: boolean;
}

function Frame({ fill, children }: { fill: string; children: ReactNode }) {
  return (
    <>
      <rect
        x="1.75"
        y="1.75"
        width="96.5"
        height="136.5"
        rx="11"
        fill={PAPER}
        stroke={INK}
        strokeWidth="3.5"
      />
      <rect x="8" y="8" width="84" height="124" rx="6" fill={fill} />
      {children}
    </>
  );
}

function Outlined({
  x,
  y,
  size,
  fill = PAPER,
  children,
}: {
  x: number;
  y: number;
  size: number;
  fill?: string;
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily="var(--font-display)"
      fontSize={size}
      fill={fill}
      stroke={INK}
      strokeWidth={size * 0.13}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {children}
    </text>
  );
}

/** The ring carries one bead per copy in the deck, so a card shows how common it is. */
function NumberFace({ value, compact }: FaceProps & { value: NumberValue }) {
  const color = NUMBER_COLORS[value];
  const beads = value === 0 ? 0 : copiesOfNumber(value);
  if (compact) {
    return (
      <Frame fill={color}>
        <circle cx="50" cy="70" r="40" fill={PAPER} opacity="0.28" />
        <Outlined x={50} y={72} size={value > 9 ? 50 : 66}>
          {value}
        </Outlined>
      </Frame>
    );
  }
  return (
    <Frame fill={color}>
      <path d="M8 98 92 42v90H8z" fill={INK} opacity="0.13" />
      <circle cx="50" cy="70" r="37" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <circle
        cx="50"
        cy="70"
        r="30"
        fill="none"
        stroke={INK}
        strokeWidth="1"
        opacity="0.45"
        strokeDasharray={value === 0 ? '4 4' : undefined}
      />
      {Array.from({ length: beads }, (_, i) => {
        const angle = (i / beads) * Math.PI * 2 - Math.PI / 2;
        return (
          <circle
            key={i}
            cx={50 + 30 * Math.cos(angle)}
            cy={70 + 30 * Math.sin(angle)}
            r="4"
            fill={color}
            stroke={INK}
            strokeWidth="1.5"
          />
        );
      })}
      <Outlined x={50} y={71} size={value > 9 ? 27 : 38} fill={color}>
        {value}
      </Outlined>
      <Outlined x={22} y={21} size={16}>
        {value}
      </Outlined>
      <g transform="rotate(180 50 70)">
        <Outlined x={22} y={21} size={16}>
          {value}
        </Outlined>
      </g>
    </Frame>
  );
}

const starburst = (spikes: number, outer: number, inner: number): string =>
  Array.from({ length: spikes * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (i / (spikes * 2)) * Math.PI * 2;
    return `${(50 + r * Math.cos(a)).toFixed(1)},${(70 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
const BURST = starburst(14, 40, 32);

function ModifierFace({ value, compact }: FaceProps & { value: ModifierValue }) {
  const times = value === 'x2';
  return (
    <Frame fill={times ? '#ff8f6b' : '#ffc53a'}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          d={`M8 ${24 + i * 22}l84 -16v8L8 ${32 + i * 22}z`}
          fill={PAPER}
          opacity="0.5"
        />
      ))}
      <polygon points={BURST} fill={PAPER} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <Outlined
        x={50}
        y={71}
        size={value === '+10' ? (compact ? 36 : 27) : compact ? 38 : 32}
        fill={times ? '#e8432e' : '#ffc53a'}
      >
        {times ? '×2' : value}
      </Outlined>
      {!compact && <Label>{times ? 'DOUBLE' : 'BONUS'}</Label>}
    </Frame>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <>
      <rect x="8" y="112" width="84" height="20" rx="4" fill={INK} />
      <text
        x="50"
        y="122.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-display)"
        fontSize="8.6"
        fill={PAPER}
      >
        {children}
      </text>
    </>
  );
}

const ACTION_FILL: Record<ActionKind, string> = {
  freeze: '#8fd3ff',
  flipThree: '#ff8fc0',
  secondChance: '#5fd39b',
};

export function ActionGlyph({ kind }: { kind: ActionKind }) {
  switch (kind) {
    case 'freeze':
      return (
        <g stroke={INK} strokeLinecap="round" fill="none">
          {[0, 60, 120].map((a) => (
            <g key={a} transform={`rotate(${a} 50 60)`}>
              <path d="M50 26v68M42 33l8 8 8-8M42 87l8-8 8 8" strokeWidth="11" />
              <path d="M50 26v68M42 33l8 8 8-8M42 87l8-8 8 8" strokeWidth="5" stroke={PAPER} />
            </g>
          ))}
        </g>
      );
    case 'flipThree':
      return (
        <g stroke={INK} strokeWidth="3">
          {[-24, 0, 24].map((a, i) => (
            <g key={a} transform={`rotate(${a} 50 100)`}>
              <rect
                x="34"
                y="30"
                width="32"
                height="46"
                rx="5"
                fill={['#ffc53a', PAPER, '#e8432e'][i]}
              />
              <circle cx="50" cy="44" r="4" fill={INK} stroke="none" />
            </g>
          ))}
          <path
            d="M34 92c8 9 24 9 32 0m0 0-1 9m1-9-9 1"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      );
    case 'secondChance':
      return (
        <g stroke={INK} strokeWidth="3">
          <circle cx="50" cy="60" r="32" fill={PAPER} />
          {[45, 135, 225, 315].map((a) => (
            <path
              key={a}
              d="M43 28.8a32 32 0 0 1 14 0l-3 16a16 16 0 0 0-8 0z"
              fill="#e8432e"
              transform={`rotate(${a} 50 60)`}
            />
          ))}
          <circle cx="50" cy="60" r="15" fill={ACTION_FILL.secondChance} />
        </g>
      );
  }
}

function ActionFace({ value, compact }: FaceProps & { value: ActionKind }) {
  return (
    <Frame fill={ACTION_FILL[value]}>
      <g transform={compact ? 'translate(-7 3) scale(1.14)' : undefined}>
        <ActionGlyph kind={value} />
      </g>
      {!compact && (
        <Label>{value === 'secondChance' ? '2ND CHANCE' : ACTION_NAMES[value].toUpperCase()}</Label>
      )}
    </Frame>
  );
}

export const cardLabel = (card: Card): string => {
  if (card.type === 'number') return `Number ${card.value}`;
  if (card.type === 'modifier')
    return card.value === 'x2' ? 'Times two modifier' : `Plus ${card.value.slice(1)} modifier`;
  return `${ACTION_NAMES[card.value]} card`;
};

export const CardFace = memo(function CardFace({ card, compact }: FaceProps & { card: Card }) {
  return (
    <svg
      viewBox="0 0 100 140"
      role="img"
      aria-label={cardLabel(card)}
      className="block h-full w-full"
    >
      {card.type === 'number' && <NumberFace value={card.value} compact={compact} />}
      {card.type === 'modifier' && <ModifierFace value={card.value} compact={compact} />}
      {card.type === 'action' && <ActionFace value={card.value} compact={compact} />}
    </svg>
  );
});

export const CardBack = memo(function CardBack() {
  return (
    <svg viewBox="0 0 100 140" aria-hidden className="block h-full w-full">
      <Frame fill="#e8432e">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d="M50 70 45.500 27h9z"
            fill="#ffc53a"
            opacity="0.55"
            transform={`rotate(${i * 30} 50 70)`}
          />
        ))}
        <rect x="8" y="8" width="84" height="124" rx="6" fill="none" stroke={INK} strokeWidth="2" />
        <circle cx="50" cy="70" r="31" fill={PAPER} stroke={INK} strokeWidth="3" />
        <path
          d="M44 49h12v13l12 21a4 4 0 0 1-4 6H36a4 4 0 0 1-4-6l12-21z"
          fill="#83cbd2"
          stroke={INK}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M37.500 76h25l4 8a2 2 0 0 1-2 3h-29a2 2 0 0 1-2-3z" fill="#e8432e" />
        <circle cx="47" cy="71" r="2.500" fill={PAPER} />
        <circle cx="54" cy="66" r="1.800" fill={PAPER} />
      </Frame>
    </svg>
  );
});
