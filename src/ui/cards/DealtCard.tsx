import { animate, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useRef } from 'react';
import type { Card } from '../../engine/cards';
import { CardBack, CardFace } from './CardFace';

export const DECK_ELEMENT_ID = 'draw-pile';

/** Where a card was just removed from, so a passed card slides over instead of being redrawn. */
const justLeft = new Map<string, { rect: DOMRect; time: number }>();

interface Props {
  card: Card;
  compact?: boolean;
  highlight?: boolean;
  className?: string;
}

/** A face-up card that flies from the deck and flips over when it first appears. */
export function DealtCard({ card, compact, highlight, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const previous = justLeft.get(card.id);
    justLeft.delete(card.id);
    const passed = previous && performance.now() - previous.time < 100 ? previous.rect : null;
    const from = passed ?? document.getElementById(DECK_ELEMENT_ID)?.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    const controls =
      !reduced && from
        ? animate(
            el,
            {
              x: [from.left - to.left, 0],
              y: [from.top - to.top, 0],
              rotateY: [passed ? 0 : 180, 0],
            },
            { duration: 0.42, ease: [0.2, 0.8, 0.25, 1] },
          )
        : null;
    return () => {
      controls?.complete();
      justLeft.set(card.id, { rect: el.getBoundingClientRect(), time: performance.now() });
    };
  }, [card.id, reduced]);

  return (
    <div className={`aspect-[5/7] shrink-0 [perspective:700px] ${className}`}>
      <div
        ref={ref}
        className={`card-3d relative h-full w-full rounded-[11%/8%] ${highlight ? 'ring-tomato ring-4' : ''}`}
      >
        <div className="h-full w-full backface-hidden">
          <CardFace card={card} compact={compact} />
        </div>
        <div className="absolute inset-0 [transform:rotateY(180deg)] backface-hidden">
          <CardBack />
        </div>
      </div>
    </div>
  );
}
