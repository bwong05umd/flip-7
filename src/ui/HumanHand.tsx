import { motion } from 'motion/react';
import { FLIP7_COUNT, scoreHand } from '../engine/scoring';
import type { Player } from '../engine/state';
import { DealtCard } from './cards/DealtCard';
import { StatusChip } from './OpponentSeat';

interface Props {
  player: Player;
  isTurn: boolean;
  isDealer: boolean;
}

export function HumanHand({ player, isTurn, isDealer }: Props) {
  const score = scoreHand(player.numbers, player.modifiers, player.status === 'busted');
  const extras = [...player.modifiers, ...player.actions];
  const uniques = new Set(player.numbers.map((c) => c.value)).size;
  const parts = [
    score.doubled ? `${score.numberSum} × 2` : score.numberSum,
    score.modifierSum && `+ ${score.modifierSum}`,
    score.flip7Bonus && `+ ${score.flip7Bonus} bonus`,
  ].filter(Boolean);

  return (
    <motion.section
      aria-label="Your hand"
      data-testid="human-hand"
      animate={player.status === 'busted' ? { x: [0, -12, 12, -8, 8, 0] } : { x: 0 }}
      transition={{ duration: 0.45 }}
      className={`panel relative flex flex-col p-3 transition-colors duration-200 sm:p-4 ${
        isTurn ? 'bg-[#fff0bd]' : ''
      }`}
    >
      {player.status === 'frozen' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="pointer-events-none absolute inset-0 rounded-xl bg-[repeating-linear-gradient(120deg,rgb(143_211_255/0.55)_0_18px,rgb(143_211_255/0.3)_18px_36px)]"
          aria-hidden
        />
      )}
      <div className="relative flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-xl sm:text-2xl">{player.name}</h2>
          {isDealer && (
            <span className="border-ink rounded-full border-2 px-1.5 text-xs font-bold">
              Dealer
            </span>
          )}
          <StatusChip status={player.status} />
        </div>
        <dl className="flex items-start gap-3 text-right leading-none sm:gap-5">
          <div className="flex flex-row-reverse items-baseline gap-1 sm:flex-col-reverse sm:items-end sm:gap-0">
            <dt className="text-sm font-semibold sm:mt-1">
              this round{parts.length > 1 && player.status !== 'busted' && ` (${parts.join(' ')})`}
            </dt>
            <dd className="font-display text-2xl sm:text-3xl" data-testid="round-score">
              {score.total}
            </dd>
          </div>
          <div className="flex flex-row-reverse items-baseline gap-1 sm:flex-col-reverse sm:items-end sm:gap-0">
            <dt className="text-sm font-semibold sm:mt-1">total</dt>
            <dd className="font-display text-2xl sm:text-3xl" data-testid="total-score">
              {player.total}
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative mt-2 flex min-h-18 flex-1 flex-wrap content-start items-end gap-1.5 sm:mt-3 sm:min-h-36 sm:gap-2.5">
        {player.numbers.map((card) => (
          <DealtCard
            key={card.id}
            card={card}
            highlight={card.id === player.bustCardId}
            className="w-12.5 sm:w-25"
          />
        ))}
        {extras.map((card) => (
          <DealtCard key={card.id} card={card} className="w-10.5 sm:w-19" />
        ))}
        {player.numbers.length + extras.length === 0 && (
          <p className="text-ink-soft self-center font-semibold">Your cards will land here.</p>
        )}
      </div>

      <div
        className="relative mt-2 flex items-center gap-1.5 sm:mt-3"
        role="img"
        aria-label={`${uniques} of 7 different numbers`}
      >
        {Array.from({ length: FLIP7_COUNT }, (_, i) => (
          <span
            key={i}
            className={`border-ink h-3 w-5 rounded-full border-2 transition-colors sm:w-8 ${i < uniques ? 'bg-tomato' : 'bg-white'}`}
          />
        ))}
        <span className="ml-1 text-sm font-semibold">{uniques} of 7 numbers</span>
      </div>
    </motion.section>
  );
}
