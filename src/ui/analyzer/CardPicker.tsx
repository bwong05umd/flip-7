import { ACTION_KINDS, MODIFIER_VALUES, NUMBER_VALUES, type Face } from '../../engine/cards';
import { cardOf, faceName } from '../../analysis/scenario';
import { CardFace } from '../cards/CardFace';

const ROWS: Face[][] = [
  NUMBER_VALUES.map((v): Face => `number:${v}`),
  [
    ...MODIFIER_VALUES.map((v): Face => `modifier:${v}`),
    ...ACTION_KINDS.map((v): Face => `action:${v}`),
  ],
];

interface Props {
  /** Says where a tapped card goes. */
  target: string;
  remaining: (face: Face) => number;
  onPick: (face: Face) => void;
  disabled?: boolean;
}

/** Every distinct card with the copies still unaccounted for. */
export function CardPicker({ target, remaining, onPick, disabled }: Props) {
  return (
    <div role="group" aria-label={`Add a card to ${target}`} className="space-y-2">
      {ROWS.map((faces, i) => (
        <div key={i} className="flex flex-wrap gap-1.5">
          {faces.map((face) => {
            const left = remaining(face);
            return (
              <button
                key={face}
                type="button"
                disabled={disabled || left <= 0}
                aria-label={`Add ${faceName(face)}, ${left} left`}
                onClick={() => onPick(face)}
                className="w-10 text-center transition-transform duration-100 not-disabled:hover:-translate-y-0.5 not-disabled:active:scale-95 disabled:opacity-30 sm:w-11"
              >
                <span className="block aspect-[5/7]">
                  <CardFace card={cardOf(face)} compact />
                </span>
                <span
                  className="mt-0.5 block text-xs leading-tight font-bold tabular-nums"
                  aria-hidden
                >
                  {left} left
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
