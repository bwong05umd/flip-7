import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { ACTION_NAMES } from '../engine/cards';
import { getPending, isLegal } from '../engine/game';
import type { GameState, Move } from '../engine/state';
import { HUMAN, type Session } from '../session/session';
import { CardStack } from './cards/CardStack';
import { DECK_ELEMENT_ID } from './cards/DealtCard';
import { Confetti } from './Confetti';
import { HistoryPanel } from './HistoryPanel';
import { HumanHand } from './HumanHand';
import { Disclaimer, Logo } from './Logo';
import { OpponentSeat } from './OpponentSeat';
import { RiskMeter } from './RiskMeter';
import { hrefOf } from './shell/route';
import { RoundDialog } from './RoundDialog';

/** Time to take in the final card before the scoreboard covers the table. */
const RESULT_DELAY_MS = 1700;

/** Whoever is currently acting or receiving cards. */
function focusSeat(game: GameState): number | null {
  if (game.phase === 'roundOver' || game.phase === 'gameOver') return null;
  const top = game.stack.at(-1);
  if (top) return top.kind === 'target' ? top.chooser : top.player;
  return game.phase === 'dealing' ? (game.dealQueue[0] ?? null) : game.turn;
}

function bannerText(game: GameState): string {
  const seat = focusSeat(game);
  if (seat === null) return game.flip7By !== null ? 'Flip 7!' : 'Round over';
  const you = seat === HUMAN;
  const name = game.players[seat]!.name;
  const top = game.stack.at(-1);
  if (top?.kind === 'flipThree') {
    return `${you ? 'You take' : `${name} takes`} ${top.remaining} more`;
  }
  if (top) return `${you ? 'You play' : `${name} plays`} ${ACTION_NAMES[top.card.value]}`;
  if (game.phase === 'dealing') return 'Dealing';
  return you ? 'Your turn' : `${name}’s turn`;
}

interface Props {
  session: Session;
  inputReady: boolean;
  autoAdvance: boolean;
  onMove: (move: Move) => void;
  onSettings: () => void;
  onPlayAgain: () => void;
  onNewGame: () => void;
  onAnalyze: () => void;
}

export function GameTable({
  session,
  inputReady,
  autoAdvance,
  onMove,
  onSettings,
  onPlayAgain,
  onNewGame,
  onAnalyze,
}: Props) {
  const { game, opponents, history, risk, notice } = session;
  const [showHistory, setShowHistory] = useState(() => window.innerWidth >= 1440);
  const closeHistory = useCallback(() => setShowHistory(false), []);

  const pending = getPending(game);
  const seat = focusSeat(game);
  const human = game.players[HUMAN]!;
  const targeting = pending.type === 'chooseTarget' && pending.player === HUMAN ? pending : null;
  const myTurn = pending.type === 'hitOrStay' && pending.player === HUMAN;
  const canHit = inputReady && myTurn;
  const canStay = canHit && isLegal(game, { type: 'stay' });
  const lastLine = history.findLast((h) => h.tone !== 'risk');

  const finished = game.phase === 'roundOver' || game.phase === 'gameOver';
  const [resultFor, setResultFor] = useState<GameState | null>(null);
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => setResultFor(game), RESULT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [finished, game]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const el = e.target;
      if (el instanceof HTMLElement && el.closest('input, textarea, select, [contenteditable]'))
        return;
      const key = e.key.toLowerCase();
      if (key === 'h' && canHit) onMove({ type: 'hit' });
      if (key === 's' && canStay) onMove({ type: 'stay' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canHit, canStay, onMove]);

  const nextRound = useCallback(() => onMove({ type: 'nextRound' }), [onMove]);
  const target = (i: number) =>
    targeting?.options.includes(i) && inputReady
      ? () => onMove({ type: 'target', target: i })
      : undefined;

  return (
    <div className="flex">
      <div className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col gap-3 px-3 pt-3 sm:gap-4 sm:px-5 lg:pb-4">
        <header className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4">
            <a href={hrefOf('home')} aria-label="Home">
              <Logo />
            </a>
            <p className="text-lg font-bold" data-testid="round">
              Round {game.round}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              className="btn px-3 py-1.5"
              aria-expanded={showHistory}
              aria-controls="history"
              onClick={() => setShowHistory((v) => !v)}
            >
              History
            </button>
            <button className="btn px-3 py-1.5" onClick={onSettings}>
              Settings
            </button>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-3 sm:gap-4">
          <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pt-1 pb-2 md:mx-0 md:justify-center md:overflow-visible md:px-0">
            {game.players.map(
              (player, i) =>
                i !== HUMAN && (
                  <OpponentSeat
                    key={i}
                    player={player}
                    personality={opponents[i]!.personality}
                    isTurn={seat === i}
                    isDealer={game.dealer === i}
                    onTarget={target(i)}
                  />
                ),
            )}
          </div>

          <div className="my-auto flex items-center justify-between gap-2 sm:justify-center sm:gap-x-8">
            <CardStack id={DECK_ELEMENT_ID} label="Deck" count={game.deck.length} />
            <div className="min-w-0 flex-1 text-center sm:w-80 sm:flex-none" role="status">
              <p className="font-display text-lg leading-tight sm:text-2xl">{bannerText(game)}</p>
              <p className="min-h-9 text-sm leading-tight font-semibold sm:min-h-6 sm:text-base">
                {lastLine?.text}
              </p>
            </div>
            <CardStack label="Discard" count={game.discard.length} topCard={game.discard.at(-1)} />
          </div>

          <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1.55fr_1fr]">
            <HumanHand player={human} isTurn={seat === HUMAN} isDealer={game.dealer === HUMAN} />
            <div className="bg-table/95 sticky bottom-0 z-20 -mx-3 flex flex-col gap-2.5 px-3 pt-1 pb-3 sm:-mx-5 sm:px-5 lg:static lg:mx-0 lg:bg-transparent lg:p-0">
              <RiskMeter onAnalyze={onAnalyze} risk={risk} status={human.status} notice={notice} />
              {targeting ? (
                <div
                  className="panel p-3"
                  role="group"
                  aria-label={`Choose who gets ${ACTION_NAMES[targeting.card.value]}`}
                >
                  <p className="mb-2 font-bold">
                    {targeting.card.value === 'secondChance' ? 'Give the spare' : 'Play'}{' '}
                    {ACTION_NAMES[targeting.card.value]} on:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {targeting.options.map((i) => (
                      <button
                        key={i}
                        className="btn bg-mustard flex-1 px-3"
                        disabled={!inputReady}
                        onClick={target(i)}
                      >
                        {i === HUMAN ? 'Yourself' : game.players[i]!.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <ActionButton
                    label="Hit"
                    shortcut="H"
                    className="bg-tomato text-white"
                    disabled={!canHit}
                    onClick={() => onMove({ type: 'hit' })}
                  />
                  <ActionButton
                    label="Stay"
                    shortcut="S"
                    className="bg-paper"
                    disabled={!canStay}
                    onClick={() => onMove({ type: 'stay' })}
                  />
                </div>
              )}
            </div>
          </div>
        </main>
        <footer className="pb-2 text-center">
          <Disclaimer />
        </footer>
      </div>

      {showHistory && <HistoryPanel history={history} onClose={closeHistory} />}

      <AnimatePresence>
        {game.flip7By !== null && resultFor !== game && (
          <motion.div
            initial={{ scale: 0.3, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: -6, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            className="pointer-events-none fixed inset-0 z-50 grid place-items-center"
            aria-hidden
          >
            <span className="border-ink bg-mustard font-display shadow-print rounded-3xl border-4 px-8 py-5 text-6xl sm:text-8xl">
              Flip 7!
            </span>
          </motion.div>
        )}
      </AnimatePresence>
      {game.flip7By !== null && <Confetti />}
      {finished && resultFor === game && (
        <RoundDialog
          game={game}
          autoAdvance={autoAdvance}
          onNextRound={nextRound}
          onPlayAgain={onPlayAgain}
          onNewGame={onNewGame}
        />
      )}
    </div>
  );
}

function ActionButton({
  label,
  shortcut,
  className,
  ...rest
}: {
  label: string;
  shortcut: string;
  className: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      {...rest}
      aria-keyshortcuts={shortcut}
      className={`btn font-display flex items-center justify-center gap-3 py-2 text-2xl sm:py-3 ${className}`}
    >
      {label}
      <kbd
        className="hidden rounded border-2 border-current px-1.5 font-sans text-sm sm:inline"
        aria-hidden
      >
        {shortcut}
      </kbd>
    </button>
  );
}
