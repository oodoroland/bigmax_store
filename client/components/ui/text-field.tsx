import type { InputHTMLAttributes, ReactNode } from "react";

/** Shared form-control styling (input, select, textarea) without a height. */
export const fieldClassName =
  "w-full rounded-lg border border-line-strong bg-surface px-4 text-body text-ink placeholder:text-ink-muted " +
  "transition-colors outline-none hover:border-ink-muted focus-visible:border-navy " +
  "focus-visible:ring-2 focus-visible:ring-navy/15 focus-visible:outline-none " +
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/15 " +
  "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-muted";

/** Single-line controls (input, select): 48px tall. */
export const inputClassName = `h-12 ${fieldClassName}`;

/** Help text and error under a field; `describedBy` lists whichever are shown, for aria-describedby. */
export function FieldMessages({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
  return (
    <>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-body-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-body-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function describedBy(id: string, hint: unknown, error: unknown): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name"> {
  id: string;
  name: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Rendered inside the field's right edge (e.g. a show-password toggle). */
  trailing?: ReactNode;
}

/**
 * Labelled input with an accessible error message (aria-invalid + aria-describedby).
 * Input text stays 16px on every screen: iOS zooms the page into smaller fields.
 */
export function TextField({ id, label, error, hint, trailing, className, ...inputProps }: TextFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-label text-ink">
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={`${inputClassName} ${trailing ? "pr-13" : ""} ${className ?? ""}`}
          {...inputProps}
        />
        {trailing ? <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div> : null}
      </div>
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}
