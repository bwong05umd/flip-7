# Flip 7: verified rules

This is the specification the engine implements. The publisher's rulebook is the source of truth.

## Sources

| Ref   | Source                                                                                                                                                                                    | Accessed   |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **R** | [Flip 7 Rules, Ruleset Edition 3.1](https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2025/12/FLIP_7-RULES.pdf), © 2025 USAopoly, Inc. (The Op), hosted by its distributor Asmodee | 2026-12-25 |
| **F** | [The Op Games: Flip 7 FAQs](https://theop.games/pages/flip-7-faqs)                                                                                                                        | 2026-12-25 |

Page numbers below refer to **R**.

## Deck: 94 cards (R p.2–3)

| Type     | Cards                                         | Count |
| -------- | --------------------------------------------- | ----- |
| Number   | 12 × twelve, 11 × eleven, … 1 × one, 1 × zero | 79    |
| Modifier | +2, +4, +6, +8, +10, x2 (one of each)         | 6     |
| Action   | Freeze, Flip Three, Second Chance (3 of each) | 9     |

## Round flow

- The dealer deals one face-up card to each player in turn order, including themself (R p.4). Every card in the game is face up.
- An Action card that appears during the deal pauses it and is resolved immediately. Dealing then continues (R p.4).
- The dealer then offers each player in turn **Hit** (take a card) or **Stay** (bank and leave the round). You may stay only if you have a card in front of you (R p.4).
- An **active player** has neither busted nor stayed (R p.6).

### Busting

Drawing a number already in your line busts you: you are out of the round and score nothing (R p.1, F). Modifier and Action cards never cause a bust (R p.8).

### Action cards (R p.6–7)

The player who is dealt the card chooses any active player as the target, including themself (F). The only active player left must target themself (R p.6, F).

- **Freeze**: the target banks their points and is out of the round. Second Chance does not block it (F).
- **Flip Three**: the target takes the next three cards one at a time.
  - Stops early on a bust or a Flip 7.
  - Every card type counts toward the three.
  - A Second Chance drawn along the way can be used straight away.
  - A Freeze or Flip Three drawn along the way is resolved after all three cards, and only if the player has not busted. It may be played on another player (F).
- **Second Chance**: kept face up. On a duplicate, discard both the Second Chance and the duplicate.
  - Using it during your turn ends the turn; you do not draw again until your next one (F).
  - Limit one each. An extra must be given to another active player who has none. If there is nobody, discard it.
  - Unused ones are discarded at the end of the round.

### End of round (R p.9)

1. No active players remain, or
2. a player has seven unique Number cards, which ends the round immediately.

## Scoring (R p.8–10, F)

1. Add the Number cards.
2. With x2, double that sum. It doubles **only** Number cards. An x2 alone is worth 0.
3. Add the +2 to +10 modifiers. These score even without any Number cards.
4. Add 15 for a Flip 7. This is never doubled.

## Next round and reshuffling (R p.12)

- Used cards are set aside, **not** shuffled back in. The remaining deck passes left to the new dealer.
- When the deck runs out, the discarded cards are shuffled into a new deck.
- In a mid-round reshuffle, all cards in front of players stay put, including those of busted players.

## End of game

At the end of a round in which someone has reached 200 points, the highest total wins (R p.12). If the leaders are tied, **all** players keep playing rounds until there is a single winner (F).

## Ambiguities and chosen interpretations

| #   | Question                                                                           | Interpretation used here                                                                                                            |
| --- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Is a player frozen or busted before receiving their first card still dealt in?     | No. They are out of the round.                                                                                                      |
| 2   | Is a player who received Flip Three cards before their first card still dealt one? | Yes. The rulebook says players may start with "three or four cards".                                                                |
| 3   | Does a player given another player's Action card "have a card in front of them"?   | Yes. Any face-up card permits staying.                                                                                              |
| 4   | When exactly does the reshuffle happen?                                            | As soon as the last card has been fully resolved. If that card ended the round, the round's cards are set aside first and included. |
| 5   | Where do a used Second Chance and its duplicate go?                                | Straight to the discard pile, so a mid-round reshuffle can bring them back.                                                         |
| 6   | Two cards were set aside during a Flip Three. In what order do they resolve?       | In the order drawn. Each is resolved completely, including any nested Flip Three, before the next.                                  |
| 7   | A player freezes themself with the first set-aside card. What about the second?    | They still choose an active target for it. If nobody is active, it has no effect.                                                   |
| 8   | Do players who are still active score when somebody else flips 7?                  | Yes. The round ends and everyone who has not busted counts their cards.                                                             |
| 9   | Who deals first, and who acts first?                                               | The first dealer is random. The player to the dealer's left acts first and the dealer last, for both the deal and turns.            |
| 10  | The box says 3+ players. What about a single opponent?                             | Allowed at the player's choice, with unchanged rules.                                                                               |
| 11  | Must a Flip Three target stop after a Second Chance is used?                       | No. The absorbed duplicate counts as one of the three cards and flipping continues.                                                 |

## Hidden information

Only the **order** of the deck is hidden. Every card is revealed before it reaches the table or the discard pile, so the deck's exact composition is always public: 94 cards, minus the table, minus the discard pile. No other uncertainty needs modelling.
