import { NUMBER_VALUES, type NumberValue } from '../../engine/cards';
import { cardOf } from '../../analysis/scenario';
import { CardFace } from '../cards/CardFace';

interface Props {
  label: string;
  value: readonly NumberValue[];
  onChange: (value: NumberValue[]) => void;
  max?: number;
}

/** Tap numbers in and out of a hand. */
export function NumberPicker({ label, value, onChange, max = 6 }: Props) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {NUMBER_VALUES.map((v) => {
        const on = value.includes(v);
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            aria-label={`${v}`}
            disabled={!on && value.length >= max}
            onClick={() =>
              onChange(on ? value.filter((x) => x !== v) : [...value, v].sort((a, b) => a - b))
            }
            className={`w-10 rounded-md transition-transform duration-150 disabled:opacity-35 sm:w-12 ${on ? 'ring-ink -translate-y-1.5 ring-4' : 'opacity-75 hover:-translate-y-0.5 hover:opacity-100'}`}
          >
            <CardFace card={cardOf(`number:${v}`)} compact />
          </button>
        );
      })}
    </div>
  );
}
