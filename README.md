# Flip 7: Risk Lab

A browser card game inspired by Flip 7. You play against one to five computer opponents while the
exact probability of busting on your next card updates with every card revealed.

Unofficial fan project, not affiliated with or endorsed by The Op Games. All artwork is original.

## Run it

Needs Node 20.19 or newer.

```sh
npm install
npm run dev
```

| Command                           | Purpose                                                |
| --------------------------------- | ------------------------------------------------------ |
| `npm test`                        | Unit tests and full simulated games                    |
| `npm run test:e2e`                | Browser tests (`npx playwright install chromium` once) |
| `npm run lint` / `npm run format` | ESLint / Prettier                                      |
| `npm run build`                   | Type-check and build to `dist/`                        |
| `npm run simulate -- 1000 hard`   | Win and bust rates per opponent personality            |

Add `?seed=123` to the URL to replay the same shuffle.

## The odds

> P(bust) = copies of your numbers left in the deck ÷ all cards left in the deck

Every card in Flip 7 is face up, so the deck's exact contents are public knowledge: 94 cards, minus
the table, minus the discard pile. Only the order is hidden, and the calculation never sees it. The
figure covers the next single card. With a Second Chance it is 0%, because a duplicate would use up
that card instead.

## How it fits together

| Folder            | Responsibility                                                       |
| ----------------- | -------------------------------------------------------------------- |
| `src/engine`      | Rules as a pure state machine; `publicView.ts` strips the deck order |
| `src/probability` | Bust probability, from public information only                       |
| `src/ai`          | Opponent decisions, from public information only                     |
| `src/session`     | Joins the three; writes the history and risk notifications           |
| `src/ui`          | React interface                                                      |

Rules, sources and interpretations are in [docs/game-rules.md](docs/game-rules.md).

## Deploy to GitHub Pages

In the repository, set **Settings → Pages → Source** to **GitHub Actions**. Each push to `main` then
deploys once CI passes.
