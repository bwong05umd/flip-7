import { useEffect } from 'react';
import type { GameState, Player } from '../engine/state';
import { Confetti } from './Confetti';
import { Dialog } from './Dialog';
import { StatusChip } from './OpponentSeat';

const AUTO_ADVANCE_MS = 9000;

interface Props {
  game: GameState;
  autoAdvance: boolean;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onNewGame: () => void;
}

export function RoundDialog({ game, autoAdvance, onNextRound, onPlayAgain, onNewGame }: Props) {
  const over = game.phase === 'gameOver';
  const counting = !over && autoAdvance;

  useEffect(() => {
    if (!counting) return;
    const timer = setTimeout(onNextRound, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [counting, onNextRound]);

  const name = (i: number) => (i === 0 ? 'You' : game.players[i]!.name);
  const title = over
    ? `${name(game.winner!)} ${game.winner === 0 ? 'win' : 'wins'}!`
    : game.flip7By !== null
      ? `${name(game.flip7By)} flipped 7!`
      : `Round ${game.round} complete`;
  const tied = !over && Math.max(...game.players.map((p) => p.total)) >= 200;

  return (
    <>
      {over && game.winner === 0 && <Confetti />}
      <Dialog title={title}>
        <p className="mb-4 font-medium">
          {over
            ? `Decided in ${game.round} ${game.round === 1 ? 'round' : 'rounds'}.`
            : tied
              ? 'The leaders are tied, so everyone plays on.'
              : 'First to 200 points wins.'}
        </p>
        <Scoreboard game={game} />
        <div className="mt-6 flex flex-wrap gap-3">
          {over ? (
            <>
              <button
                className="btn bg-tomato flex-1 py-3 text-lg text-white"
                onClick={onPlayAgain}
              >
                Play again
              </button>
              <button className="btn flex-1 py-3 text-lg" onClick={onNewGame}>
                New game
              </button>
            </>
          ) : (
            <button
              className="btn bg-mustard relative flex-1 overflow-hidden py-3 text-lg"
              onClick={onNextRound}
            >
              Next round
              {counting && (
                <span
                  className="bg-ink absolute inset-x-0 bottom-0 h-1.5 origin-left"
                  style={{ animation: `drain ${AUTO_ADVANCE_MS}ms linear forwards` }}
                  aria-hidden
                />
              )}
            </button>
          )}
        </div>
        {counting && (
          <p className="text-ink-soft mt-3 text-sm">
            The next round starts by itself. You can turn this off in Settings.
          </p>
        )}
      </Dialog>
    </>
  );
}

function Scoreboard({ game }: { game: GameState }) {
  const rows = game.players
    .map((player: Player, seat) => ({ player, seat }))
    .sort((a, b) => b.player.total - a.player.total);
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-ink border-b-3 text-sm">
          <th className="py-1.5 font-bold">Player</th>
          <th className="py-1.5 text-right font-bold">This round</th>
          <th className="py-1.5 text-right font-bold">Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ player, seat }) => (
          <tr
            key={seat}
            className={`border-ink/20 border-b-2 ${seat === 0 ? 'bg-mustard/35' : ''}`}
          >
            <th scope="row" className="py-2 pl-2 font-bold">
              {player.name}
              {seat === 0 && ' (you)'}
              <span className="ml-2">
                <StatusChip status={player.status} />
              </span>
              {game.flip7By === seat && (
                <span className="border-ink bg-mustard inline-block rotate-2 rounded-md border-2 px-1.5 text-sm">
                  Flip 7
                </span>
              )}
            </th>
            <td className="py-2 text-right text-lg tabular-nums">+{player.roundScores.at(-1)}</td>
            <td className="font-display py-2 pr-2 text-right text-xl tabular-nums">
              {player.total}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
