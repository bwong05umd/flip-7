# Flip 7: Probability Lab

An interactive look at the discrete math inside a card game. In Flip 7 you lose the round by drawing
a number you already hold, so one question matters: **what is the chance the next card busts me?**

**Live:** https://bwong05umd.github.io/flip-7/

Unofficial fan project, not affiliated with or endorsed by The Op Games. All artwork is original.

| Page              | What it does                                                                       |
| ----------------- | ---------------------------------------------------------------------------------- |
| **Learn**         | Seven short interactive lessons, from sets to the law of large numbers             |
| **Hand Analyzer** | Rebuild a moment from a real game and see every step of the calculation            |
| **Experiment**    | Draw up to a million random cards and compare the result with the formula          |
| **Play**          | A complete game against simulated opponents, which can be replayed in the Analyzer |

## A five-minute demo

1. **Home.** Tap 12 off and on. The fraction changes from 8/92 to 19/91. High cards are riskier because more copies exist.
2. **Learn, step 5.** Reveal a match, then a non-match. The risk falls, then rises, though the hand never changed.
3. **Learn, step 6.** Drag the slider. However many cards are hidden, the total stays the same.
4. **Hand Analyzer.** Type `3 7 12`, switch to **Table** and give Player 2 a 12. The table shows what that information was worth. Try the **What if** tab.
5. **Test this by experiment.** Press +100,000 and watch the line settle on the formula.
6. **Play** a round, then open "How is this calculated?" and replay the game in the Analyzer.

## Run it

Needs Node 20.19 or newer.

```sh
npm install
npm run dev
```

| Command                           | Purpose                                                |
| --------------------------------- | ------------------------------------------------------ |
| `npm test`                        | Unit and integration tests                             |
| `npm run test:e2e`                | Browser tests (`npx playwright install chromium` once) |
| `npm run lint` / `npm run format` | ESLint / Prettier                                      |
| `npm run build`                   | Type-check and build to `dist/`                        |
| `npm run simulate -- 1000 hard`   | Win and bust rates per opponent personality            |

Add `?seed=123` before the `#` in the URL to replay the same shuffle.

## How it fits together

| Folder            | Responsibility                                                            |
| ----------------- | ------------------------------------------------------------------------- |
| `src/engine`      | Rules as a pure state machine; `publicView.ts` strips the deck order      |
| `src/probability` | The one bust calculation, its step-by-step trace, and hypergeometric sums |
| `src/analysis`    | Hand-entered scenarios: validation, certainty, replay, what-if, storage   |
| `src/experiment`  | Monte Carlo draws from a trace's own sample space                         |
| `src/ai`          | Opponent decisions, from public information only                          |
| `src/session`     | Joins engine, opponents and odds for live play                            |
| `src/ui`          | React interface                                                           |

There is one probability calculator, `bustRisk`. Live play and the Analyzer both call it, and
experiments sample from its result.

- [docs/math.md](docs/math.md): the math, its assumptions and its limits
- [docs/game-rules.md](docs/game-rules.md): verified rules and sources

## Deployment

Each push to `main` deploys to GitHub Pages once CI passes.
