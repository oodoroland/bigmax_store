import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDownIcon } from "@/components/icons";
import { FieldMessages, describedBy, inputClassName } from "@/components/ui/text-field";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "name" | "onChange"> {
  id: string;
  name: string;
  label: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string;
}

/** Native select (best on phones: the OS picker), styled like the text inputs. */
export function SelectField({ id, label, options, onChange, hint, error, className, ...selectProps }: SelectFieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-label text-ink">
        {label}
      </label>
      <div className="relative mt-2">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClassName} appearance-none pr-11`}
          {...selectProps}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-ink-muted" />
      </div>
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}
