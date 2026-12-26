import type { ReactNode } from 'react';
import type { Card } from '../engine/cards';
import { CardFace } from './cards/CardFace';
import { Dialog } from './Dialog';

function Row({ card, children }: { card: Card; children: ReactNode }) {
  return (
    <li className="flex items-center gap-4">
      <div className="w-14 shrink-0">
        <CardFace card={card} />
      </div>
      <p>{children}</p>
    </li>
  );
}

export function RulesDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to play" onClose={onClose} wide>
      <div className="space-y-4 leading-snug">
        <p>
          <strong>Reach 200 points first.</strong> On your turn, <strong>hit</strong> to take a card
          or <strong>stay</strong> to bank your points. Draw a number you already have and you{' '}
          <strong>bust</strong>, scoring nothing this round.
        </p>
        <ul className="space-y-3">
          <Row card={{ id: 'r1', type: 'number', value: 7 }}>
            <strong>Numbers</strong> score their value. The deck holds twelve 12s, eleven 11s, and
            so on down to one 1 and one 0. The beads on each card show how many copies exist. Seven
            different numbers is a <strong>Flip 7</strong>: the round ends and you gain 15 points.
          </Row>
          <Row card={{ id: 'r2', type: 'modifier', value: '+4' }}>
            <strong>Modifiers</strong> add points and can never bust you. ×2 doubles your number
            cards only.
          </Row>
          <Row card={{ id: 'r3', type: 'action', value: 'freeze' }}>
            <strong>Freeze</strong> makes any active player bank their points and leave the round.
          </Row>
          <Row card={{ id: 'r4', type: 'action', value: 'flipThree' }}>
            <strong>Flip Three</strong> makes any active player take three cards, one at a time.
          </Row>
          <Row card={{ id: 'r5', type: 'action', value: 'secondChance' }}>
            <strong>Second Chance</strong> absorbs one duplicate, then both cards are discarded. You
            can hold only one; pass on any extra.
          </Row>
        </ul>
        <p>
          Used cards stay out of the deck until it runs out, so keeping count pays off. If the
          leaders are tied at 200 or more, play continues.
        </p>
        <p>
          Shortcuts: <kbd className="font-bold">H</kbd> hit, <kbd className="font-bold">S</kbd>{' '}
          stay, <kbd className="font-bold">Esc</kbd> close.
        </p>
      </div>
    </Dialog>
  );
}
