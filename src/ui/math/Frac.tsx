import type { Fraction } from '../../probability/fraction';

/** A stacked fraction that screen readers hear as "a over b". */
export function Frac({ num, den, className = '' }: Fraction & { className?: string }) {
  return (
    <span
      className={`inline-flex flex-col items-center align-middle leading-none tabular-nums ${className}`}
    >
      <span className="px-1 pb-[0.12em]">{num}</span>
      <span className="sr-only"> over </span>
      <span className="border-t-[0.09em] border-current px-1 pt-[0.12em]">{den}</span>
    </span>
  );
}

/** Set notation: {3, 7, 12}. */
export const setText = (values: readonly (number | string)[]): string =>
  values.length === 0 ? '∅' : `{${values.join(', ')}}`;
