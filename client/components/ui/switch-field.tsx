interface SwitchFieldProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** On/off setting that applies when the form is saved. The whole row is the 44px touch target. */
export function SwitchField({ id, label, description, checked, onChange, disabled }: SwitchFieldProps) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-describedby={description ? `${id}-description` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span>
        <span className="block text-label text-ink">{label}</span>
        {description ? (
          <span id={`${id}-description`} className="mt-0.5 block text-body-sm text-ink-muted">
            {description}
          </span>
        ) : null}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-navy" : "bg-line-strong"}`}
      >
        <span
          className={`absolute top-1 left-1 size-5 rounded-full bg-surface shadow-sm transition-transform ${checked ? "translate-x-5" : ""}`}
        />
      </span>
    </button>
  );
}
