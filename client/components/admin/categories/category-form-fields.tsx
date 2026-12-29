import { ChevronRightIcon } from "@/components/icons";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { TextareaField } from "@/components/ui/textarea-field";
import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  type CategoryField,
  type CategoryFormErrors,
  type CategoryFormValues,
} from "@/lib/catalog/category-form";
import { slugify, SLUG_MAX_LENGTH } from "@/lib/catalog/slug";

interface CategoryFormFieldsProps {
  values: CategoryFormValues;
  errors: CategoryFormErrors;
  onChange: <F extends CategoryField>(field: F, value: CategoryFormValues[F]) => void;
  parentOptions: readonly SelectOption[];
  /** The category has subcategories, so it must stay top level (two levels at most). */
  parentLocked: boolean;
  editing: boolean;
  showAdvanced: boolean;
  onToggleAdvanced: (open: boolean) => void;
  /** Free slug the server proposed after a clash. */
  slugSuggestion: string | null;
}

export function CategoryFormFields(props: CategoryFormFieldsProps) {
  const { values, errors, onChange, parentOptions, parentLocked, editing, showAdvanced, onToggleAdvanced, slugSuggestion } = props;
  const generatedSlug = slugify(values.name);

  return (
    <>
      <TextField
        id="category-name"
        name="name"
        label="Name"
        value={values.name}
        onChange={(event) => onChange("name", event.target.value)}
        error={errors.name}
        maxLength={NAME_MAX_LENGTH}
        autoComplete="off"
        data-autofocus={editing ? undefined : true}
      />

      <SelectField
        id="category-parent"
        name="parentId"
        label="Parent category"
        options={parentOptions}
        value={values.parentId}
        onChange={(value) => onChange("parentId", value)}
        disabled={parentLocked}
        error={errors.parentId}
        hint={
          parentLocked
            ? "It has subcategories, so it stays a top-level category."
            : "Leave as none for a top-level category."
        }
      />

      <TextareaField
        id="category-description"
        name="description"
        label="Description (optional)"
        value={values.description}
        maxLength={DESCRIPTION_MAX_LENGTH}
        onChange={(event) => onChange("description", event.target.value)}
        error={errors.description}
        placeholder="A short line shoppers see on the category page."
      />

      <SwitchField
        id="category-visible"
        label="Show in store"
        description="Hidden categories stay off the store. Hiding a top-level category also hides its subcategories."
        checked={values.isVisible}
        onChange={(checked) => onChange("isVisible", checked)}
      />

      <details
        open={showAdvanced}
        onToggle={(event) => onToggleAdvanced(event.currentTarget.open)}
        className="group border-t border-line pt-2"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-label text-ink [&::-webkit-details-marker]:hidden">
          Advanced
          <ChevronRightIcon className="size-5 text-ink-muted transition-transform group-open:rotate-90" />
        </summary>
        <div className="pt-2">
          <TextField
            id="category-slug"
            name="slug"
            label="Slug"
            value={values.slug}
            onChange={(event) => onChange("slug", event.target.value)}
            error={errors.slug}
            maxLength={SLUG_MAX_LENGTH}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder={editing ? undefined : generatedSlug || "generated-from-name"}
            hint={
              editing
                ? "Part of this category's web address. Changing it breaks existing links to the old address."
                : "Part of this category's web address. Leave blank to generate it from the name."
            }
          />
          {slugSuggestion ? (
            <button
              type="button"
              onClick={() => onChange("slug", slugSuggestion)}
              className="mt-1 min-h-11 text-body-sm font-semibold text-navy underline underline-offset-2"
            >
              Use “{slugSuggestion}” instead
            </button>
          ) : null}
        </div>
      </details>
    </>
  );
}
