export function Logo({ large, as: Tag = 'h1' }: { large?: boolean; as?: 'h1' | 'span' }) {
  return (
    <Tag
      className={`font-display inline-block leading-[0.85] ${large ? 'text-6xl sm:text-8xl' : 'text-xl sm:text-2xl'}`}
    >
      <span
        className={`text-tomato [-webkit-text-stroke-color:var(--color-ink)] [paint-order:stroke_fill] ${
          large
            ? 'drop-shadow-[5px_5px_0_var(--color-ink)] [-webkit-text-stroke-width:8px]'
            : 'drop-shadow-[2px_2px_0_var(--color-ink)] [-webkit-text-stroke-width:4px]'
        }`}
      >
        Flip 7
      </span>{' '}
      <span
        className={`bg-ink text-mustard inline-block -rotate-2 rounded-md align-middle ${
          large ? 'mt-3 px-3 py-2 text-3xl sm:text-4xl' : 'px-1.5 py-1 text-[0.6em]'
        }`}
      >
        Probability Lab
      </span>
    </Tag>
  );
}

export const Disclaimer = () => (
  <p className="text-ink-soft text-xs leading-snug">
    Unofficial fan project, not affiliated with or endorsed by The Op Games. Flip 7 is a trademark
    of USAopoly, Inc. All artwork here is original.
  </p>
);
