import { createDeck, type ActionCard, type Card, type NumberCard } from './cards';
import { nextRandom, shuffle } from './rng';
import { FLIP7_COUNT, scoreHand, WINNING_SCORE } from './scoring';
import type { DrawContext, Frame, GameEvent, GameState, Move, Pending, Player } from './state';

export class IllegalMoveError extends Error {}

const emptyHand = {
  status: 'active',
  numbers: [],
  modifiers: [],
  actions: [],
  bustCardId: null,
} as const satisfies Partial<Player>;

/** Seats clockwise from the player left of `dealer`, with the dealer last. */
const seatsFrom = (dealer: number, count: number): number[] =>
  Array.from({ length: count }, (_, i) => (dealer + 1 + i) % count);

export const hasSecondChance = (p: Pick<Player, 'actions'>): boolean =>
  p.actions.some((c) => c.value === 'secondChance');

export const roundScore = (p: Player): number =>
  scoreHand(p.numbers, p.modifiers, p.status === 'busted').total;

export function createGame(names: readonly string[], seed: number): GameState {
  if (names.length < 2) throw new Error('A game needs at least two players');
  const [r, rng1] = nextRandom(seed | 0);
  const [deck, rng] = shuffle(createDeck(), rng1);
  const dealer = Math.floor(r * names.length);
  return {
    version: 0,
    rng,
    phase: 'dealing',
    round: 1,
    dealer,
    players: names.map((name) => ({ ...emptyHand, name, total: 0, roundScores: [] })),
    deck,
    discard: [],
    dealQueue: seatsFrom(dealer, names.length),
    turn: dealer,
    stack: [],
    flip7By: null,
    winner: null,
    events: [{ type: 'roundStart', round: 1, dealer }],
  };
}

/** Everyone a held action card may legally be played on. */
function targetOptions(s: GameState, frame: Extract<Frame, { kind: 'target' }>): number[] {
  return s.players.flatMap((p, i) => {
    if (p.status !== 'active') return [];
    if (frame.card.value === 'secondChance' && (i === frame.chooser || hasSecondChance(p))) {
      return [];
    }
    return [i];
  });
}

export function getPending(s: GameState): Pending {
  if (s.phase === 'gameOver') return { type: 'gameOver' };
  if (s.phase === 'roundOver') return { type: 'roundOver' };
  const top = s.stack.at(-1);
  if (top?.kind === 'target') {
    const options = targetOptions(s, top);
    if (options.length > 1) {
      return { type: 'chooseTarget', player: top.chooser, card: top.card, options };
    }
    return { type: 'auto' };
  }
  if (top || s.phase === 'dealing') return { type: 'auto' };
  const p = s.players[s.turn]!;
  return {
    type: 'hitOrStay',
    player: s.turn,
    canStay: p.numbers.length + p.modifiers.length + p.actions.length > 0,
  };
}

export function isLegal(s: GameState, move: Move): boolean {
  const pending = getPending(s);
  switch (move.type) {
    case 'auto':
      return pending.type === 'auto';
    case 'hit':
      return pending.type === 'hitOrStay';
    case 'stay':
      return pending.type === 'hitOrStay' && pending.canStay;
    case 'target':
      return pending.type === 'chooseTarget' && pending.options.includes(move.target);
    case 'nextRound':
      return pending.type === 'roundOver';
  }
}

/** Pure transition. Each move reveals at most one card, so the UI can pace every reveal. */
export function applyMove(state: GameState, move: Move): GameState {
  if (!isLegal(state, move)) throw new IllegalMoveError(`Illegal move: ${move.type}`);
  const m = new Mutation(state);
  switch (move.type) {
    case 'auto':
      m.auto();
      break;
    case 'hit':
      m.hit();
      break;
    case 'stay':
      m.stay();
      break;
    case 'target':
      m.playHeldCard(move.target);
      break;
    case 'nextRound':
      m.nextRound();
      break;
  }
  return m.finish();
}

type Draft = { -readonly [K in keyof GameState]: GameState[K] };

/** Works on a shallow copy; every nested value is replaced, never mutated. */
class Mutation {
  private readonly s: Draft;
  private readonly events: GameEvent[] = [];

  constructor(state: GameState) {
    this.s = { ...state };
  }

  auto(): void {
    const top = this.s.stack.at(-1);
    if (top?.kind === 'flipThree') {
      this.setStack([...this.s.stack.slice(0, -1), { ...top, remaining: top.remaining - 1 }]);
      this.draw(top.player, 'flipThree');
    } else if (top) {
      this.playHeldCard(targetOptions(this.s, top)[0] ?? null);
    } else {
      const [player, ...rest] = this.s.dealQueue;
      this.s.dealQueue = rest;
      this.draw(player!, 'deal');
    }
  }

  hit(): void {
    this.draw(this.s.turn, 'hit');
  }

  stay(): void {
    const player = this.s.turn;
    this.patch(player, { status: 'stayed' });
    this.emit({ type: 'stay', player, score: roundScore(this.s.players[player]!) });
  }

  /** Resolves the held action card on top of the stack. Null means nobody can receive it. */
  playHeldCard(target: number | null): void {
    const frame = this.s.stack.at(-1);
    if (frame?.kind !== 'target') throw new Error('No action card is being held');
    this.setStack(this.s.stack.slice(0, -1));
    const { chooser, card } = frame;

    if (target === null) {
      if (card.value === 'secondChance') {
        this.removeAction(chooser, card);
        this.s.discard = [...this.s.discard, card];
        this.emit({ type: 'secondChanceDiscarded', player: chooser });
      }
      return;
    }

    this.removeAction(chooser, card);
    this.patch(target, { actions: [...this.s.players[target]!.actions, card] });
    if (card.value === 'freeze') {
      this.patch(target, { status: 'frozen' });
      const score = roundScore(this.s.players[target]!);
      this.emit({ type: 'freeze', by: chooser, target, score });
    } else if (card.value === 'flipThree') {
      this.emit({ type: 'flipThree', by: chooser, target });
      this.setStack([
        ...this.s.stack,
        { kind: 'flipThree', player: target, remaining: 3, setAside: [] },
      ]);
    } else {
      this.emit({ type: 'secondChanceGiven', from: chooser, to: target });
      this.emit({ type: 'secondChanceGained', player: target });
    }
  }

  nextRound(): void {
    const s = this.s;
    const table = s.players.flatMap((p): Card[] => [...p.numbers, ...p.modifiers, ...p.actions]);
    s.discard = [...s.discard, ...table];
    s.players = s.players.map((p) => ({ ...p, ...emptyHand }));
    s.dealer = (s.dealer + 1) % s.players.length;
    s.turn = s.dealer;
    s.round += 1;
    s.phase = 'dealing';
    s.dealQueue = seatsFrom(s.dealer, s.players.length);
    s.flip7By = null;
    this.emit({ type: 'roundStart', round: s.round, dealer: s.dealer });
  }

  finish(): GameState {
    if (this.s.phase !== 'roundOver') this.settle();
    if (this.s.phase !== 'roundOver' && this.s.phase !== 'gameOver') this.reshuffleIfEmpty();
    return { ...this.s, version: this.s.version + 1, events: this.events };
  }

  private draw(player: number, context: DrawContext): void {
    const card = this.s.deck.at(-1);
    if (!card) throw new Error('Deck is empty');
    this.s.deck = this.s.deck.slice(0, -1);
    this.emit({ type: 'draw', player, card, context });
    const p = this.s.players[player]!;
    if (card.type === 'number') this.receiveNumber(player, card);
    else if (card.type === 'modifier') this.patch(player, { modifiers: [...p.modifiers, card] });
    else this.receiveAction(player, card);
  }

  private receiveNumber(player: number, card: NumberCard): void {
    const p = this.s.players[player]!;
    if (!p.numbers.some((c) => c.value === card.value)) {
      this.patch(player, { numbers: [...p.numbers, card] });
      if (p.numbers.length + 1 === FLIP7_COUNT) {
        this.s.flip7By = player;
        this.emit({ type: 'flip7', player });
      }
      return;
    }
    const shield = p.actions.find((c) => c.value === 'secondChance');
    if (shield) {
      this.removeAction(player, shield);
      this.s.discard = [...this.s.discard, card, shield];
      this.emit({ type: 'secondChanceUsed', player, card });
      return;
    }
    this.patch(player, { numbers: [...p.numbers, card], status: 'busted', bustCardId: card.id });
    this.emit({ type: 'bust', player, card });
  }

  private receiveAction(player: number, card: ActionCard): void {
    const p = this.s.players[player]!;
    const alreadyProtected = hasSecondChance(p);
    this.patch(player, { actions: [...p.actions, card] });
    if (card.value === 'secondChance' && !alreadyProtected) {
      this.emit({ type: 'secondChanceGained', player });
      return;
    }
    const top = this.s.stack.at(-1);
    if (card.value !== 'secondChance' && top?.kind === 'flipThree') {
      this.setStack([...this.s.stack.slice(0, -1), { ...top, setAside: [...top.setAside, card] }]);
      this.emit({ type: 'setAside', player, card });
      return;
    }
    this.setStack([...this.s.stack, { kind: 'target', chooser: player, card }]);
  }

  /** Ends the round if needed, unwinds finished Flip Threes, and moves the turn along. */
  private settle(): void {
    const s = this.s;
    if (s.flip7By !== null || s.players.every((p) => p.status !== 'active')) {
      this.endRound();
      return;
    }
    const top = s.stack.at(-1);
    if (top?.kind === 'flipThree') {
      const alive = s.players[top.player]!.status === 'active';
      if (!alive || top.remaining === 0) {
        // Set-aside cards resolve in the order they were drawn, so push them in reverse.
        const held = alive ? [...top.setAside].reverse() : [];
        this.setStack([
          ...s.stack.slice(0, -1),
          ...held.map((card): Frame => ({ kind: 'target', chooser: top.player, card })),
        ]);
      }
    }
    if (s.stack.length > 0) return;

    if (s.phase === 'dealing') {
      // Anyone knocked out before their first card is out of the round and is not dealt in.
      s.dealQueue = s.dealQueue.filter((i) => s.players[i]!.status === 'active');
      if (s.dealQueue.length > 0) return;
      s.phase = 'playing';
      s.turn = s.dealer;
    }
    // The turn advances only once a hit/stay (or the deal) is completely resolved.
    s.turn = seatsFrom(s.turn, s.players.length).find((i) => s.players[i]!.status === 'active')!;
  }

  private endRound(): void {
    const s = this.s;
    s.stack = [];
    s.dealQueue = [];
    s.phase = 'roundOver';
    const scores = s.players.map(roundScore);
    s.players = s.players.map((p, i) => ({
      ...p,
      total: p.total + scores[i]!,
      roundScores: [...p.roundScores, scores[i]!],
    }));
    this.emit({ type: 'roundEnd', round: s.round, scores });

    const best = Math.max(...s.players.map((p) => p.total));
    if (best < WINNING_SCORE) return;
    const leaders = s.players.flatMap((p, i) => (p.total === best ? [i] : []));
    if (leaders.length > 1) {
      this.emit({ type: 'tieBreak' });
      return;
    }
    s.phase = 'gameOver';
    s.winner = leaders[0]!;
    this.emit({ type: 'gameEnd', winner: leaders[0]! });
  }

  private reshuffleIfEmpty(): void {
    if (this.s.deck.length > 0) return;
    const count = this.s.discard.length;
    [this.s.deck, this.s.rng] = shuffle(this.s.discard, this.s.rng);
    this.s.discard = [];
    this.emit({ type: 'reshuffle', count });
  }

  private patch(player: number, changes: Partial<Player>): void {
    this.s.players = this.s.players.map((p, i) => (i === player ? { ...p, ...changes } : p));
  }

  private removeAction(player: number, card: ActionCard): void {
    const actions = this.s.players[player]!.actions.filter((c) => c.id !== card.id);
    this.patch(player, { actions });
  }

  private setStack(stack: readonly Frame[]): void {
    this.s.stack = stack;
  }

  private emit(event: GameEvent): void {
    this.events.push(event);
  }
}
