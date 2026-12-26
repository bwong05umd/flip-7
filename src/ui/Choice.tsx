interface Props<T extends string | number> {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  hint?: string;
}

/** Segmented radio group. */
export function Choice<T extends string | number>({
  legend,
  name,
  value,
  options,
  onChange,
  hint,
}: Props<T>) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{legend}</legend>
      <div className="border-ink flex overflow-hidden rounded-xl border-3">
        {options.map((o) => (
          <label
            key={o.value}
            className="border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:bg-mustard has-focus-visible:text-ink hover:bg-mustard/50 flex-1 cursor-pointer border-r-3 py-2 text-center font-bold last:border-r-0"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={o.value === value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <p className="text-ink-soft mt-1.5 text-sm">{hint}</p>}
    </fieldset>
  );
}
