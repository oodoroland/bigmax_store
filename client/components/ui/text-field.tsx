import type { InputHTMLAttributes, ReactNode } from "react";

/** Shared input styling so every form control matches the design system. */
export const inputClassName =
  "h-12 w-full rounded-lg border border-line-strong bg-surface px-4 text-body text-ink placeholder:text-ink-muted " +
  "transition-colors outline-none hover:border-ink-muted focus-visible:border-navy " +
  "focus-visible:ring-2 focus-visible:ring-navy/15 focus-visible:outline-none " +
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/15";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name"> {
  id: string;
  name: string;
  label: string;
  error?: string;
  /** Rendered inside the field's right edge (e.g. a show-password toggle). */
  trailing?: ReactNode;
}

/**
 * Labelled input with an accessible error message (aria-invalid + aria-describedby).
 * Input text stays 16px on every screen: iOS zooms the page into smaller fields.
 */
export function TextField({ id, label, error, trailing, className, ...inputProps }: TextFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="block text-label text-ink">
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${inputClassName} ${trailing ? "pr-13" : ""} ${className ?? ""}`}
          {...inputProps}
        />
        {trailing ? <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div> : null}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-body-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
