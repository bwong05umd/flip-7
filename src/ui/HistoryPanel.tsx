import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Tone } from '../session/narrate';
import type { HistoryEntry } from '../session/session';

const MARK: Record<Tone, string> = {
  neutral: 'bg-ink/30',
  good: 'bg-[#2f9e63]',
  bad: 'bg-tomato',
  special: 'bg-mustard',
  risk: 'bg-ink',
};

interface Props {
  history: readonly HistoryEntry[];
  onClose: () => void;
}

/** Oldest first, following the latest entry unless the reader has scrolled back. A side column on wide screens and a slide-over on small ones. */
export function HistoryPanel({ history, onClose }: Props) {
  const listRef = useRef<HTMLOListElement>(null);
  const following = useRef(true);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && following.current) list.scrollTop = list.scrollHeight;
  }, [history]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside
      id="history"
      aria-label="Game history"
      className="border-ink bg-paper fixed inset-y-0 right-0 z-40 flex w-80 max-w-[88vw] flex-col border-l-3 xl:sticky xl:top-0 xl:h-dvh xl:shrink-0"
    >
      <div className="border-ink flex items-center justify-between border-b-3 px-4 py-2.5">
        <h2 className="font-display text-lg">History</h2>
        <button className="btn px-3 py-1" onClick={onClose}>
          Hide
        </button>
      </div>
      <ol
        ref={listRef}
        tabIndex={0}
        aria-label="Recent actions"
        onScroll={({ currentTarget: el }) => {
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="flex-1 overflow-y-auto px-4 py-2"
      >
        {history.map((e) => (
          <li
            key={e.id}
            className={`flex gap-2.5 py-1 leading-snug ${e.tone === 'risk' ? 'text-ink-soft pl-3 text-sm' : ''} ${
              e.tone === 'special' ? 'font-bold' : ''
            }`}
          >
            <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${MARK[e.tone]}`} aria-hidden />
            {e.text}
          </li>
        ))}
      </ol>
    </aside>
  );
}
