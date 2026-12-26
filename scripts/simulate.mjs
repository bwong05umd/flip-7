// Plays computer-only games and prints win rates per personality.
// Usage: npm run simulate -- [games] [easy|normal|hard]
import { createServer } from 'vite';

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

const games = Number(process.argv[2] ?? 500);
const difficulty = process.argv[3] ?? 'normal';
if (!Number.isInteger(games) || games < 1 || !['easy', 'normal', 'hard'].includes(difficulty)) {
  console.error('Usage: npm run simulate -- [games] [easy|normal|hard]');
  process.exit(1);
}

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const { createGame, getPending, applyMove } = await vite.ssrLoadModule('/src/engine/game.ts');
const { toPublicView } = await vite.ssrLoadModule('/src/engine/publicView.ts');
const { decideHitOrStay, chooseTarget } = await vite.ssrLoadModule('/src/ai/opponents.ts');

const ids = ['conservative', 'balanced', 'gambler', 'wildcard'];
const stats = Object.fromEntries(ids.map((id) => [id, { wins: 0, busts: 0, flip7s: 0 }]));
let rounds = 0;

for (let seed = 0; seed < games; seed++) {
  let s = createGame(ids, seed);
  while (s.phase !== 'gameOver') {
    const p = getPending(s);
    const me = { personality: ids[p.player], difficulty };
    const view = toPublicView(s);
    if (p.type === 'auto') s = applyMove(s, { type: 'auto' });
    else if (p.type === 'roundOver') s = applyMove(s, { type: 'nextRound' });
    else if (p.type === 'hitOrStay') {
      s = applyMove(s, { type: decideHitOrStay(view, p.player, me, Math.random) });
    } else {
      const target = chooseTarget(view, p.player, p.card.value, p.options, me, Math.random);
      s = applyMove(s, { type: 'target', target });
    }
    for (const e of s.events) {
      if (e.type === 'bust') stats[ids[e.player]].busts++;
      if (e.type === 'flip7') stats[ids[e.player]].flip7s++;
      if (e.type === 'roundEnd') rounds++;
    }
  }
  stats[ids[s.winner]].wins++;
}

console.log(`${games} games, ${difficulty}, ${(rounds / games).toFixed(1)} rounds per game`);
console.table(
  Object.fromEntries(
    ids.map((id) => [
      id,
      {
        'win %': +((100 * stats[id].wins) / games).toFixed(1),
        'bust % of rounds': +((100 * stats[id].busts) / rounds).toFixed(1),
        'flip 7 % of rounds': +((100 * stats[id].flip7s) / rounds).toFixed(1),
      },
    ]),
  ),
);
await vite.close();
