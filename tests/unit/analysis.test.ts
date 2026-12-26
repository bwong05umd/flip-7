import { describe, expect, it } from 'vitest';
import {
  analyze,
  assumptions,
  beforeBust,
  explainChange,
  ineligibleReason,
  missingInfo,
  nextRevealRange,
  whatIfPresets,
} from '../../src/analysis/analyze';
import {
  addCard,
  cautions,
  emptySnapshot,
  patchPlayer,
  remainingOf,
  removeCard,
  reshuffle,
  SECOND_CHANCE,
  setPlayerCount,
  setStatus,
  unseenCount,
  validate,
  type Snapshot,
} from '../../src/analysis/scenario';
import {
  currentSnapshot,
  fromJson,
  loadScenarios,
  results,
  storeScenarios,
  toJson,
  type Scenario,
} from '../../src/analysis/storage';
import { parseCards } from '../../src/analysis/textEntry';
import type { Face } from '../../src/engine/cards';
import { n } from '../helpers';

const table = (...hands: Face[][]): Snapshot =>
  hands.reduce((s, faces, i) => patchPlayer(s, i, { faces }), emptySnapshot(hands.length));
const nums = (...v: number[]) => v.map(n);
const base = table(nums(3, 7, 12), nums(12, 5), nums(7));

describe('card entry', () => {
  it('adds, removes and counts cards', () => {
    let s = addCard(emptySnapshot(2), { player: 0 }, n(12));
    expect(remainingOf(s, n(12))).toBe(11);
    s = addCard(s, 'previousRounds', n(12));
    expect(remainingOf(s, n(12))).toBe(10);
    expect(unseenCount(removeCard(s, 'previousRounds', n(12)))).toBe(93);
  });

  it('keeps hands when the player count changes', () => {
    const s = setPlayerCount(base, 5);
    expect(s.players).toHaveLength(5);
    expect(s.players[1]!.faces).toEqual(nums(12, 5));
  });

  it('reads quick text', () => {
    expect(parseCards('3, 7 12, +4, X2, sc, Flip Three')).toEqual({
      faces: [n(3), n(7), n(12), 'modifier:+4', 'modifier:x2', SECOND_CHANCE, 'action:flipThree'],
      unknown: [],
    });
    expect(parseCards('13, foo, 5')).toEqual({ faces: [n(5)], unknown: ['13', 'foo'] });
  });
});

describe('impossible states', () => {
  it.each<[string, Snapshot, RegExp]>([
    ['too many copies', table(nums(1), nums(1)), /only 1 1 card/],
    [
      'too many across piles',
      { ...table(nums(2)), discard: nums(2), previousRounds: nums(2) },
      /only 2 2 cards/,
    ],
    ['active duplicate', table(nums(5, 5)), /marked as busted/],
    ['two shields', table([SECOND_CHANCE, SECOND_CHANCE]), /only one Second Chance/],
    [
      'bust with a shield',
      setStatus(table([...nums(5, 5), SECOND_CHANCE]), 0, 'busted'),
      /while holding/,
    ],
    ['staying empty-handed', setStatus(table([], nums(3)), 0, 'stayed'), /at least one card/],
    [
      'two Flip 7s',
      table(nums(1, 2, 3, 4, 5, 6, 7), nums(12, 11, 10, 9, 8, 7, 6)),
      /Only one player/,
    ],
    ['deck too big', { ...base, deckCount: 89 }, /cannot hold 89/],
    ['complete but short', { ...base, record: 'complete', deckCount: 80 }, /8 cards are missing/],
  ])('%s', (_, s, message) => {
    expect(validate(s).join(' ')).toMatch(message);
  });

  it('accepts a busted hand, and drops the duplicate when un-busted', () => {
    const s = patchPlayer(base, 1, { faces: nums(12, 5, 12), status: 'busted' });
    expect(validate(s)).toEqual([]);
    expect(setStatus(s, 1, 'active').players[1]!.faces).toEqual(nums(12, 5));
  });

  it('points out probably missing cards', () => {
    expect(cautions(setStatus(base, 1, 'frozen'))[0]).toMatch(/Add the Freeze card/);
  });
});

describe('levels', () => {
  it('uses more information at each level', () => {
    const s = { ...base, previousRounds: nums(12, 3, 9) };
    expect(analyze(s, 'quick', 0)!.trace.bust).toEqual({ num: 19, den: 91 });
    expect(analyze(s, 'table', 0)!.trace.bust).toEqual({ num: 17, den: 88 });
    expect(analyze(s, 'full', 0)!.trace.bust).toEqual({ num: 15, den: 85 });
    expect(analyze(s, 'quick', 0)!.ignored).toBe(6);
  });

  it('labels certainty honestly', () => {
    const of = (s: Snapshot, l: 'quick' | 'table' | 'full') => analyze(s, l, 0)!.certainty;
    const complete: Snapshot = { ...base, record: 'complete' };
    expect(of(complete, 'quick')).toBe('estimate');
    expect(of(base, 'full')).toBe('conditional');
    expect(of(complete, 'full')).toBe('exact');
    // The table level leaves the discards out, so it is not exact even with a complete record.
    expect(of({ ...complete, previousRounds: nums(9) }, 'table')).toBe('conditional');
    expect(of({ ...base, record: 'selective' }, 'full')).toBe('estimate');
    // Counting the deck can prove completeness on its own.
    expect(of({ ...base, deckCount: 88 }, 'full')).toBe('exact');
    expect(of({ ...base, deckCount: 60 }, 'full')).toBe('conditional');
  });

  it('states assumptions, and what is missing unless exact', () => {
    const quick = analyze(base, 'quick', 0)!;
    expect(assumptions(base, quick).join(' ')).toMatch(
      /does not mean those cards are still in the deck/,
    );
    expect(missingInfo(base, quick).length).toBeGreaterThan(2);
    const complete: Snapshot = { ...base, record: 'complete' };
    expect(missingInfo(complete, analyze(complete, 'full', 0)!)).toEqual([]);
  });

  it('returns discards to the sample space on a reshuffle', () => {
    const s = reshuffle({ ...base, discard: [n(12), SECOND_CHANCE], previousRounds: nums(12, 3) });
    expect(analyze(s, 'full', 0)!.trace.bust).toEqual({ num: 17, den: 88 });
  });

  it('separates duplicates from busts under Second Chance', () => {
    const { trace } = analyze(table([...nums(3, 7, 12), SECOND_CHANCE]), 'quick', 0)!;
    expect(trace).toMatchObject({
      duplicate: { num: 19, den: 90 },
      bust: { num: 0, den: 90 },
      protected: true,
    });
  });

  it('shows how one more reveal would move the figure', () => {
    const r = nextRevealRange(analyze(base, 'table', 0)!);
    expect(r.ifMatch).toBeCloseTo(16 / 87, 12);
    expect(r.ifOther).toBeCloseTo(17 / 87, 12);
  });
});

describe('finished hands', () => {
  const busted = patchPlayer(base, 1, { faces: nums(12, 5, 12), status: 'busted' });

  it('gives no next draw to players who are out, or after a Flip 7', () => {
    expect(analyze(busted, 'full', 1)).toBeNull();
    expect(ineligibleReason(busted, 1)).toMatch(/busted/);
    const over = patchPlayer(base, 2, { faces: nums(1, 2, 4, 6, 8, 9, 10), status: 'active' });
    expect(analyze(over, 'full', 0)).toBeNull();
    expect(ineligibleReason(over, 0)).toMatch(/flipped 7/);
  });

  it('can look at the moment before the bust, putting the duplicate back', () => {
    const before = beforeBust(busted, 1)!;
    expect(analyze(before, 'full', 1)!.trace.outcomes).toBe(unseenCount(busted) + 1);
    expect(beforeBust(base, 1)).toBeNull();
  });
});

describe('what-if', () => {
  it('leaves the original alone and explains the difference', () => {
    const frozen = JSON.stringify(base);
    const [match, other, fewer, shield] = whatIfPresets(base, 0);
    const a = analyze(base, 'full', 0)!.trace;
    const after = (p: typeof match) => {
      const s = p!.apply!(base);
      expect(validate(s)).toEqual([]);
      return analyze(s, 'full', 0)!.trace;
    };
    expect(match!.label).toContain('12');
    expect(after(match).bust).toEqual({ num: 16, den: 87 });
    expect(after(other).bust).toEqual({ num: 17, den: 87 });
    expect(after(fewer).bust).toEqual({ num: 7, den: 89 });
    expect(after(shield).bust).toEqual({ num: 0, den: 87 });
    expect(JSON.stringify(base)).toBe(frozen);
    expect(explainChange(a, after(match)).join(' ')).toMatch(/12 left: 10 → 9.*17 → 16.*88 → 87/);
    expect(explainChange(a, a)).toEqual(['Nothing in the calculation changed.']);
  });
});

describe('saving', () => {
  const scenario: Scenario = {
    id: 'a',
    title: 'Christmas game',
    date: '2026-12-25',
    notes: 'Lost',
    kind: 'recorded',
    level: 'full',
    snapshot: base,
    events: [
      { type: 'draw', player: 0, face: n(12) },
      { type: 'draw', player: 1, face: n(12) },
    ],
  };

  it('round-trips through storage with results', () => {
    const box = new Map<string, string>();
    const storage = {
      getItem: (k: string) => box.get(k) ?? null,
      setItem: (k: string, v: string) => void box.set(k, v),
    };
    storeScenarios(storage, [scenario, { ...scenario, id: 'b', events: null }]);
    expect(loadScenarios(storage)).toEqual([scenario, { ...scenario, id: 'b', events: null }]);
    expect(JSON.parse(toJson([scenario])).scenarios[0].results[0]).toEqual({
      player: 'You',
      fraction: '5/46',
      probability: 10 / 92,
      certainty: 'conditional',
    });
    expect(results(scenario)).toHaveLength(3);
    expect(currentSnapshot(scenario).players[0]!.faces).toEqual([n(12)]);
  });

  it.each([
    ['garbage', '{', /not valid JSON/],
    ['another file', '{"a":1}', /not exported/],
    ['unknown card', toJson([scenario]).replaceAll('number:7', 'number:77'), /unknown card/],
    [
      'impossible hand',
      toJson([{ ...scenario, events: null }]).replaceAll('number:7', 'number:3'),
      /impossible/,
    ],
    [
      'impossible history',
      toJson([{ ...scenario, events: [{ type: 'draw', player: 0, face: n(1) }] }]).replace(
        '"player": 0',
        '"player": 9',
      ),
      /impossible event/,
    ],
  ])('rejects %s', (_, json, message) => {
    const r = fromJson(json);
    expect(r.ok ? '' : r.error).toMatch(message);
  });
});
