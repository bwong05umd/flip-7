import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  /** Omit for dialogs that need an answer; Escape then does nothing. */
  onClose?: () => void;
  children: ReactNode;
  wide?: boolean;
}

/** Native modal dialog: focus trapping and inert background come from the browser. */
export function Dialog({ title, onClose, children, wide }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        onClose?.();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => e.target === ref.current && onClose?.()}
      className={`panel text-ink m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto p-0 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}
    >
      <div className="p-5 sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2
            id={titleId}
            tabIndex={-1}
            autoFocus
            className="font-display text-2xl leading-tight outline-none"
          >
            {title}
          </h2>
          {onClose && (
            <button className="btn px-3 py-1" onClick={onClose}>
              Close
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}
