import { useCallback, useState } from 'react';
import { emptySnapshot } from '../../analysis/scenario';
import { loadScenarios, storeScenarios, type Scenario } from '../../analysis/storage';

export const newScenario = (changes: Partial<Scenario> = {}): Scenario => ({
  id: crypto.randomUUID(),
  title: '',
  date: '',
  notes: '',
  kind: 'recorded',
  level: 'quick',
  snapshot: emptySnapshot(3),
  events: null,
  ...changes,
});

interface State {
  readonly scenario: Scenario;
  /** Selected point in the event history; 0 is before the first event. */
  readonly cursor: number;
  readonly past: readonly { readonly scenario: Scenario; readonly cursor: number }[];
}

const UNDO_LIMIT = 100;

/** Lives above the router, so work survives moving between pages. */
export function useAnalyzer() {
  const [state, setState] = useState<State>(() => ({
    scenario: newScenario(),
    cursor: 0,
    past: [],
  }));
  const [saved, setSaved] = useState(() => {
    try {
      return loadScenarios(localStorage);
    } catch {
      return [];
    }
  });
  const [storageFailed, setStorageFailed] = useState(false);

  const change = useCallback(
    (changes: Partial<Scenario>, cursor?: number) =>
      setState((s) => ({
        scenario: { ...s.scenario, ...changes },
        cursor: cursor ?? s.cursor,
        past: [...s.past, { scenario: s.scenario, cursor: s.cursor }].slice(-UNDO_LIMIT),
      })),
    [],
  );
  const open = useCallback(
    (scenario: Scenario) => setState({ scenario, cursor: scenario.events?.length ?? 0, past: [] }),
    [],
  );
  const undo = useCallback(
    () =>
      setState((s) => {
        const previous = s.past.at(-1);
        return previous ? { ...previous, past: s.past.slice(0, -1) } : s;
      }),
    [],
  );
  const setCursor = useCallback((cursor: number) => setState((s) => ({ ...s, cursor })), []);

  const store = useCallback((next: Scenario[]) => {
    setSaved(next);
    try {
      storeScenarios(localStorage, next);
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  }, []);

  return { ...state, change, open, undo, setCursor, saved, store, storageFailed };
}

export type Analyzer = ReturnType<typeof useAnalyzer>;
