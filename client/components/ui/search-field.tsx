import type { InputHTMLAttributes } from "react";
import { SearchIcon } from "@/components/icons";
import { inputClassName } from "@/components/ui/text-field";

interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type" | "onChange" | "value"> {
  id: string;
  /** Read by screen readers; the placeholder is only a hint. */
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Search input for list screens: leading icon, visually hidden label, 16px text (no iOS zoom). */
export function SearchField({ id, label, value, onChange, className, ...inputProps }: SearchFieldProps) {
  return (
    <div className={`relative ${className ?? ""}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        spellCheck={false}
        className={`${inputClassName} pl-12`}
        {...inputProps}
      />
    </div>
  );
}
