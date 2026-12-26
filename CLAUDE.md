# Flip 7: Risk Lab

Client-side React + TypeScript game with a live, exact bust-probability read-out. See README.md for
commands and folder layout.

## Rules of the codebase

- `docs/game-rules.md` is the rules spec, from the publisher's rulebook. Change it before changing rule behaviour.
- `src/probability` and `src/ai` take a `PublicView`, never `GameState` (which holds the hidden deck order). ESLint enforces this.
- `applyMove` is pure and reveals at most one card per move, so the UI can pace every reveal.
- Each card is always in exactly one place: deck, discard, or in front of a player. Tests check all 94.
- The metric is next-single-card bust risk. No hit/stay advice, expected values or multi-draw forecasts in the UI.
- Notifications and history may only show changes that were calculated.
- Artwork must be original; do not copy official card designs or logos.

## Before finishing a change

`npm run format && npm run lint && npm run build && npm test && npm run test:e2e`
