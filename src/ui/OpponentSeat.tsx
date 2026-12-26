import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { PERSONALITIES, type PersonalityId } from '../ai/opponents';
import { roundScore } from '../engine/game';
import type { Player, PlayerStatus } from '../engine/state';
import { DealtCard } from './cards/DealtCard';

const AVATAR: Record<PersonalityId, { fill: string; art: ReactNode }> = {
  // Snail, die, scales, swirl.
  conservative: {
    fill: '#5fd39b',
    art: (
      <>
        <path d="M8 33h27c4 0 5-4 5-9l-1-5" fill="none" />
        <circle cx="21" cy="22" r="11" fill="#fffdf6" />
        <path d="M21 22a3 3 0 1 1 3 3 6 6 0 1 1 3-6" fill="none" />
        <path d="m39 19-3-6m3 6 4-5" fill="none" />
      </>
    ),
  },
  gambler: {
    fill: '#e8432e',
    art: (
      <>
        <rect
          x="11"
          y="11"
          width="26"
          height="26"
          rx="6"
          fill="#fffdf6"
          transform="rotate(12 24 24)"
        />
        {[
          [18, 16.5],
          [31, 19.5],
          [24, 24],
          [17, 28.5],
          [30, 31.5],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1.6" fill="#17223b" />
        ))}
      </>
    ),
  },
  balanced: {
    fill: '#ffc53a',
    art: (
      <>
        <path d="M24 10v27M16 37h16M10 16h28" fill="none" />
        <path d="M5 27h12l-6-11zM31 27h12l-6-11z" fill="#fffdf6" />
      </>
    ),
  },
  wildcard: {
    fill: '#ff8fc0',
    art: (
      <>
        <path
          d="m24 7 5 9 10-2-2 10 8 6-10 3-1 10-9-5-9 5-1-10-10-3 8-6-2-10 10 2z"
          fill="#fffdf6"
        />
        <path d="M20.500 22c0-5 8-5 8 0 0 3-4 3-4 6m0 4v.1" fill="none" />
      </>
    ),
  },
};

const STATUS: Record<PlayerStatus, { label: string; className: string } | null> = {
  active: null,
  stayed: { label: 'Stayed', className: 'bg-risk-low' },
  frozen: { label: '❄ Frozen', className: 'bg-[#8fd3ff]' },
  busted: { label: '✕ Bust', className: 'bg-tomato text-white' },
};

export function StatusChip({ status }: { status: PlayerStatus }) {
  const s = STATUS[status];
  if (!s) return null;
  return (
    <motion.span
      initial={{ scale: 1.8, rotate: -14, opacity: 0 }}
      animate={{ scale: 1, rotate: -4, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      className={`border-ink inline-block rounded-md border-2 px-1.5 text-sm font-bold whitespace-nowrap ${s.className}`}
    >
      {s.label}
    </motion.span>
  );
}

interface Props {
  player: Player;
  personality: PersonalityId;
  isTurn: boolean;
  isDealer: boolean;
  /** Present while the human may play an action card on this player. */
  onTarget?: () => void;
}

export function OpponentSeat({ player, personality, isTurn, isDealer, onTarget }: Props) {
  const { fill, art } = AVATAR[personality];
  const cards = [...player.numbers, ...player.modifiers, ...player.actions];
  const out = player.status !== 'active';

  return (
    <motion.section
      aria-label={player.name}
      data-testid="opponent"
      animate={player.status === 'busted' ? { x: [0, -7, 7, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.4 }}
      className={`border-ink relative flex w-56 shrink-0 snap-start flex-col rounded-2xl border-3 p-2.5 transition-[background-color,box-shadow] duration-200 md:w-auto md:max-w-96 md:flex-1 ${
        isTurn ? 'bg-mustard shadow-print' : out ? 'bg-paper/70' : 'bg-paper shadow-print-sm'
      }`}
    >
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 48 48" className="size-10 shrink-0" aria-hidden>
          <circle cx="24" cy="24" r="22.500" fill={fill} stroke="#17223b" strokeWidth="3" />
          <g stroke="#17223b" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round">
            {art}
          </g>
        </svg>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-lg leading-tight font-bold">{player.name}</h2>
            {isDealer && (
              <span className="border-ink rounded-full border-2 px-1.5 text-xs font-bold">
                Dealer
              </span>
            )}
          </div>
          <p className="truncate text-xs font-medium" title={PERSONALITIES[personality].blurb}>
            {PERSONALITIES[personality].label}
          </p>
        </div>
        <div className="text-right leading-none">
          <div className="font-display text-xl">{player.total}</div>
          <div className="mt-0.5 text-xs font-semibold">total</div>
        </div>
      </div>

      <div className="mt-2 flex min-h-11 flex-wrap content-start gap-1 md:min-h-[3.6rem]">
        {cards.map((card) => (
          <DealtCard
            key={card.id}
            card={card}
            compact
            highlight={card.id === player.bustCardId}
            className={`w-8 md:w-9 ${out ? 'opacity-70' : ''}`}
          />
        ))}
      </div>

      <div className="mt-auto flex min-h-7 items-center justify-between gap-2 pt-1.5">
        <span className="text-sm font-semibold">
          <strong className="text-base">{roundScore(player)}</strong> this round
        </span>
        <StatusChip status={player.status} />
      </div>
      {onTarget && (
        <button
          onClick={onTarget}
          className="border-tomato absolute -inset-1 rounded-2xl border-4 border-dashed"
          aria-label={`Choose ${player.name}`}
        />
      )}
    </motion.section>
  );
}
