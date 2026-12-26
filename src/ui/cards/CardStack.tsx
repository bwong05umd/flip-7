import type { Card } from '../../engine/cards';
import { CardBack, CardFace } from './CardFace';

interface Props {
  label: string;
  count: number;
  /** Shown face up on top; omit for a face-down pile. */
  topCard?: Card;
  id?: string;
}

/** A pile whose thickness follows the number of cards in it. */
export function CardStack({ label, count, topCard, id }: Props) {
  const layers = Math.min(4, Math.ceil(count / 20));
  return (
    <div
      className="flex flex-col items-center gap-1 sm:flex-row sm:gap-3"
      role="group"
      aria-label={`${label}: ${count} cards`}
    >
      <div id={id} className="relative aspect-[5/7] w-9 sm:w-14">
        {count === 0 ? (
          <div className="border-ink/50 h-full w-full rounded-lg border-3 border-dashed" />
        ) : (
          Array.from({ length: layers }, (_, i) => {
            const top = i === layers - 1;
            return (
              <div
                key={i}
                className="absolute inset-0"
                style={{ transform: `translate(${-i * 2}px, ${-i * 2}px)` }}
              >
                {top && topCard ? <CardFace card={topCard} compact /> : <CardBack />}
              </div>
            );
          })
        )}
      </div>
      <div className="flex items-baseline gap-1 leading-none sm:block" aria-hidden>
        <div className="font-display text-sm sm:text-xl">{count}</div>
        <div className="text-xs font-semibold sm:mt-1 sm:text-sm">{label}</div>
      </div>
    </div>
  );
}
