interface SegmentedControlProps<T extends string> {
  /** Names the group for screen readers, e.g. "Show categories". */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * A small set of mutually exclusive views over the same list (Active / Archived). Buttons with
 * aria-pressed: each press switches the view in place, without moving focus.
 */
export function SegmentedControl<T extends string>({ label, options, value, onChange, className }: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className={`inline-flex rounded-lg border border-line bg-canvas p-1 ${className ?? ""}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={
            "min-h-11 flex-1 rounded-md px-4 text-control whitespace-nowrap transition-colors " +
            "text-ink-muted hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-sm"
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
