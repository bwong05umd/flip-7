# The math

## Notation

| Symbol | Meaning                                          |
| ------ | ------------------------------------------------ |
| D      | The deck, a multiset with \|D\| = 94             |
| m(v)   | Copies of number v: m(0) = 1, otherwise m(v) = v |
| H      | The numbers in a hand, a set                     |
| s(v)   | Copies of v that have been seen                  |
| N      | Cards not seen: the size of the sample space     |
| K      | Cards not seen that match H                      |

## The calculation

```
K = Σ (m(v) − s(v)) over v in H
N = 94 − cards seen
P(duplicate) = K / N
```

- **Counting.** After a uniform shuffle each unseen card is equally likely to be next, so probability is a ratio of counts.
- **Addition rule.** One card cannot be both a 3 and a 7. The events are disjoint, so their probabilities add.
- **Complement.** P(no duplicate) = 1 − K/N.
- **Conditioning.** A revealed match gives (K−1)/(N−1), which is below K/N whenever K < N. A revealed non-match gives K/(N−1), which is above K/N whenever K > 0.
- **Second Chance.** The first duplicate is absorbed, so P(immediate bust) = 0 while P(duplicate) is still K/N.

Each result concerns one hypothetical next card. It is not the risk of a whole Flip Three, nor of a
later turn after other players have drawn.

## When some cards were never recorded

Suppose N cards are unseen, K match, and only n of the N are physically in the deck. The number of
matches in the deck, J, is hypergeometric:

```
P(J = j) = C(K, j) · C(N−K, n−j) / C(N, n)
P(match) = Σ P(J = j) · j/n = E[J]/n = (nK/N)/n = K/N
```

n cancels. That is **exchangeability**: with no information separating the unseen cards, each is
equally likely to be next, wherever the others are. The app checks this identity with exact integers.

**It needs these assumptions:**

1. The shuffle was uniform.
2. Cards are unrecorded for reasons unrelated to their values.
3. Other players' choices are not treated as evidence. Someone staying does hint at their hand. The app ignores this, because using it would require inventing a model of how they play.

## Three kinds of answer

| Label           | When                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------- |
| **Exact**       | Every card revealed since the last shuffle is entered, or a physical count of the deck proves none is missing |
| **Conditional** | Some cards may be missing at random; the sum above applies                                                    |
| **Estimate**    | Quick mode's baseline deck (94 minus one hand), or a record that may be missing particular cards              |

## Hindsight

A replayed bust shows the probability **before** the card was drawn. Observing the bust does not turn
that into 100%: the figure describes what could be known at the time.

## Checking by experiment

The observed share after t independent trials has standard error √(p(1−p)/t). The shaded band is
±1.96 standard errors, which holds about 95% of runs at any one trial count. It is a normal
approximation, so it is rough for small t.

## Limits

- One standard 94-card deck, up to 8 players.
- Turn order is not enforced in a replay, since remembered games may skip turns. Card counts and card effects are.
- After a reshuffle with unrecorded cards, a replay can no longer be exact, and the app says so.
- Saved scenarios live in one browser. Export them to keep or move them.
