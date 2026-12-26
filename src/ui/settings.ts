import { useCallback, useState } from 'react';
import type { GameConfig } from '../session/session';

export type Speed = 'normal' | 'fast';

export interface Settings extends GameConfig {
  readonly speed: Speed;
  readonly autoAdvance: boolean;
}

const KEY = 'flip7-risk-lab:settings';
const DEFAULTS: Settings = {
  playerName: '',
  opponents: 3,
  difficulty: 'normal',
  speed: 'normal',
  autoAdvance: true,
};

function load(): Settings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const s = { ...DEFAULTS, ...(raw as Partial<Settings>) };
    // Ignore anything unexpected left in storage.
    return {
      playerName: typeof s.playerName === 'string' ? s.playerName.slice(0, 16) : '',
      opponents: [1, 2, 3, 4, 5].includes(s.opponents) ? s.opponents : DEFAULTS.opponents,
      difficulty: ['easy', 'normal', 'hard'].includes(s.difficulty) ? s.difficulty : 'normal',
      speed: s.speed === 'fast' ? 'fast' : 'normal',
      autoAdvance: s.autoAdvance !== false,
    };
  } catch {
    return DEFAULTS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load);
  const update = useCallback((changes: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...current, ...changes };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Private browsing: settings simply last for this visit.
      }
      return next;
    });
  }, []);
  return [settings, update] as const;
}
