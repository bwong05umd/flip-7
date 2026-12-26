import { DIFFICULTY_BLURBS, type Difficulty } from '../ai/opponents';
import type { Card } from '../engine/cards';
import { CardBack, CardFace } from './cards/CardFace';
import { Choice } from './Choice';
import type { Settings } from './settings';

const FAN: Card[] = [
  { id: 'a', type: 'number', value: 3 },
  { id: 'b', type: 'action', value: 'secondChance' },
  { id: 'c', type: 'number', value: 7 },
  { id: 'd', type: 'modifier', value: 'x2' },
  { id: 'e', type: 'number', value: 12 },
];

interface Props {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  onStart: () => void;
  onRules: () => void;
}

export function SetupScreen({ settings, onChange, onStart, onRules }: Props) {
  return (
    <div className="mx-auto grid max-w-6xl content-center items-center gap-8 px-4 py-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
      <div>
        <h1 className="font-display text-4xl leading-none sm:text-6xl">Watch the odds in play</h1>
        <p className="mt-5 max-w-md text-lg leading-snug font-medium">
          Play a round against simulated opponents. The exact bust probability updates with every
          card, and you can replay the whole game in the Analyzer afterwards.
        </p>
        <div className="mt-8 flex h-40 items-end pl-3 sm:h-56" aria-hidden>
          {FAN.map((card, i) => (
            <div
              key={card.id}
              className="-ml-3 w-20 origin-bottom transition-transform duration-200 hover:-translate-y-3 sm:w-28"
              style={{ rotate: `${(i - 2) * 7}deg`, translate: `0 ${Math.abs(i - 2) * 9}px` }}
            >
              <CardFace card={card} />
            </div>
          ))}
          <div className="-ml-3 hidden w-28 translate-y-8 rotate-[21deg] sm:block">
            <CardBack />
          </div>
        </div>
      </div>

      <form
        className="panel space-y-5 p-5 sm:p-7"
        onSubmit={(e) => {
          e.preventDefault();
          onStart();
        }}
      >
        <h2 className="font-display text-2xl">Set the table</h2>
        <label className="block">
          <span className="mb-2 block font-bold">Your name</span>
          <input
            value={settings.playerName}
            maxLength={16}
            autoComplete="off"
            placeholder="Player"
            onChange={(e) => onChange({ playerName: e.target.value })}
            className="border-ink placeholder:text-ink-soft w-full rounded-xl border-3 bg-white px-3 py-2 text-lg"
          />
        </label>
        <Choice
          legend="Computer opponents"
          name="opponents"
          value={settings.opponents}
          options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
          onChange={(opponents) => onChange({ opponents })}
        />
        <Choice<Difficulty>
          legend="Difficulty"
          name="difficulty"
          value={settings.difficulty}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'normal', label: 'Normal' },
            { value: 'hard', label: 'Hard' },
          ]}
          onChange={(difficulty) => onChange({ difficulty })}
          hint={DIFFICULTY_BLURBS[settings.difficulty]}
        />
        <div className="flex gap-3 pt-1">
          <button
            type="submit"
            className="btn bg-tomato font-display flex-1 py-3 text-xl text-white"
          >
            Deal me in
          </button>
          <button type="button" className="btn" onClick={onRules}>
            Rules
          </button>
        </div>
      </form>
    </div>
  );
}
