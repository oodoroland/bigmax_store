import { ChevronRightIcon } from "@/components/icons";
import { TextField } from "@/components/ui/text-field";
import { slugify, SLUG_MAX_LENGTH } from "@/lib/catalog/slug";

interface SlugSectionProps {
  id: string;
  /** "category" or "brand", used in the hints. */
  entity: string;
  value: string;
  /** The name, to preview the slug generated on create. */
  name: string;
  error?: string;
  onChange: (slug: string) => void;
  editing: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** Free slug the server proposed after a clash. */
  suggestion: string | null;
}

/** Collapsed "Advanced" section holding the slug (most staff never need to touch it). */
export function SlugSection({ id, entity, value, name, error, onChange, editing, open, onToggle, suggestion }: SlugSectionProps) {
  return (
    <details
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="group border-t border-line pt-2"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-label text-ink [&::-webkit-details-marker]:hidden">
        Advanced
        <ChevronRightIcon className="size-5 text-ink-muted transition-transform group-open:rotate-90" />
      </summary>
      <div className="pt-2">
        <TextField
          id={id}
          name="slug"
          label="Slug"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          error={error}
          maxLength={SLUG_MAX_LENGTH}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          placeholder={editing ? undefined : slugify(name) || "generated-from-name"}
          hint={
            editing
              ? `Part of this ${entity}'s web address. Changing it breaks existing links to the old address.`
              : `Part of this ${entity}'s web address. Leave blank to generate it from the name.`
          }
        />
        {suggestion ? (
          <button
            type="button"
            onClick={() => onChange(suggestion)}
            className="mt-1 min-h-11 text-body-sm font-semibold text-navy underline underline-offset-2"
          >
            Use “{suggestion}” instead
          </button>
        ) : null}
      </div>
    </details>
  );
}
