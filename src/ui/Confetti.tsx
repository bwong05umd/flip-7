import { motion, useReducedMotion } from 'motion/react';

const COLORS = ['#e8432e', '#ffc53a', '#fffdf6', '#5fd39b', '#ff8fc0', '#2f7fd6'];

// Fixed pseudo-random spread, so rendering stays pure.
const PIECES = Array.from({ length: 60 }, (_, i) => ({
  left: (i * 61.8) % 100,
  delay: ((i * 37) % 50) / 100,
  drift: ((i * 53) % 160) - 80,
  spin: 360 + ((i * 97) % 540),
  color: COLORS[i % COLORS.length],
}));

export function Confetti() {
  if (useReducedMotion()) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {PIECES.map((p, i) => (
        <motion.div
          key={i}
          className="border-ink absolute -top-6 h-5 w-3.5 rounded-sm border-2"
          style={{ left: `${p.left}%`, backgroundColor: p.color }}
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: '110vh', x: p.drift, rotate: p.spin, opacity: [1, 1, 0] }}
          transition={{ duration: 2.2, delay: p.delay, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}
