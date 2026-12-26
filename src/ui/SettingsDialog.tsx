import { useState } from 'react';
import { Choice } from './Choice';
import { Dialog } from './Dialog';
import type { Settings, Speed } from './settings';

interface Props {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  onClose: () => void;
  onRules: () => void;
  onRestart: () => void;
  onNewGame: () => void;
}

/** Ends the current game, so it asks for a second press. */
function ConfirmButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      className={`btn flex-1 ${armed ? 'bg-mustard' : ''}`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? 'End this game?' : label}
    </button>
  );
}

export function SettingsDialog({
  settings,
  onChange,
  onClose,
  onRules,
  onRestart,
  onNewGame,
}: Props) {
  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="space-y-5">
        <Choice<Speed>
          legend="Game speed"
          name="speed"
          value={settings.speed}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'fast', label: 'Fast' },
          ]}
          onChange={(speed) => onChange({ speed })}
        />
        <label className="flex cursor-pointer items-center gap-3 font-bold">
          <input
            type="checkbox"
            className="accent-ink size-5"
            checked={settings.autoAdvance}
            onChange={(e) => onChange({ autoAdvance: e.target.checked })}
          />
          Start the next round automatically
        </label>
        <button className="btn w-full" onClick={onRules}>
          How to play
        </button>
        <div className="flex flex-wrap gap-3">
          <ConfirmButton label="Restart game" onConfirm={onRestart} />
          <ConfirmButton label="New game" onConfirm={onNewGame} />
        </div>
      </div>
    </Dialog>
  );
}
