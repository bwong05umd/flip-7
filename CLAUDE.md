# Flip 7: Probability Lab

A client-side React + TypeScript learning tool about the discrete math in Flip 7. The math is the
point; the playable game is one exhibit. See README.md for commands and folder layout.

## Rules of the codebase

- `docs/game-rules.md` is the rules spec, from the publisher's rulebook. Change it before changing rule behaviour.
- `src/probability`, `src/ai`, `src/analysis` and `src/experiment` never touch `GameState`, which holds the hidden deck order. ESLint enforces this.
- `bustRisk` is the only probability calculator. Explanations come from `buildTrace`, which throws if its steps do not reproduce that result.
- Label every Analyzer result exact, conditional or estimate, as defined in `docs/math.md`. Never invent missing cards or history.
- What-if scenarios work on a copy and never change the recorded one.
- `applyMove` is pure and reveals at most one card per move, so the UI can pace every reveal.
- Each card is always in exactly one place: deck, discard, or in front of a player. Tests check all 94.
- The metric is next-single-card bust risk. No hit/stay advice, expected values or multi-draw forecasts in the UI. Monte Carlo is only for checking a calculated result.
- Notifications and history may only show changes that were calculated.
- Artwork must be original; do not copy official card designs or logos.

## Before finishing a change

`npm run format && npm run lint && npm run build && npm test && npm run test:e2e`
