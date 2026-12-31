import { SlugSection } from "@/components/admin/catalog/slug-section";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH } from "@/lib/catalog/catalog-form";
import type { CategoryField, CategoryFormErrors, CategoryFormValues } from "@/lib/catalog/category-form";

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

      <SlugSection
        id="category-slug"
        entity="category"
        value={values.slug}
        name={values.name}
        error={errors.slug}
        onChange={(slug) => onChange("slug", slug)}
        editing={editing}
        open={showAdvanced}
        onToggle={onToggleAdvanced}
        suggestion={slugSuggestion}
      />
    </>
  );
}
