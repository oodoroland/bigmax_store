import type { TextareaHTMLAttributes } from "react";
import { FieldMessages, describedBy, fieldClassName } from "@/components/ui/text-field";

interface TextareaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "name" | "value"> {
  id: string;
  name: string;
  label: string;
  value: string;
  /** Shown as a live "12/500" counter; the server enforces the same limit. */
  maxLength: number;
  error?: string;
}

/** Multi-line text with a character counter. Not hard-capped, so a paste can be trimmed rather than cut off. */
export function TextareaField({ id, label, value, maxLength, error, rows = 4, ...textareaProps }: TextareaFieldProps) {
  const over = value.length > maxLength;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-label text-ink">
          {label}
        </label>
        <span id={`${id}-count`} className={`text-small ${over ? "font-semibold text-danger" : "text-ink-muted"}`}>
          {value.length}/{maxLength}
        </span>
      </div>
      <textarea
        id={id}
        value={value}
        rows={rows}
        aria-invalid={error || over ? true : undefined}
        aria-describedby={[`${id}-count`, describedBy(id, undefined, error)].filter(Boolean).join(" ")}
        className={`${fieldClassName} mt-2 block resize-y py-3`}
        {...textareaProps}
      />
      <FieldMessages id={id} error={error} />
    </div>
  );
}
