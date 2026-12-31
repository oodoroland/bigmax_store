"use client";

import { useState, type FormEvent } from "react";
import { FormErrorAlert } from "@/components/admin/catalog/form-error-alert";
import { CategoryFormFields } from "@/components/admin/categories/category-form-fields";
import { Button } from "@/components/ui/button";
import { Drawer, drawerBodyClassName, drawerFooterClassName, drawerFormClassName } from "@/components/ui/drawer";
import type { Category } from "@/lib/api/categories";
import {
  initialValues,
  isDirty,
  toCreateInput,
  toUpdateInput,
  validateCategory,
  type CategoryField,
  type CategoryFormValues,
} from "@/lib/catalog/category-form";
import { useSaveCategory } from "@/lib/catalog/category-mutations";
import { useCatalogFormErrors } from "@/lib/catalog/use-catalog-form-errors";
import { useCategories } from "@/lib/catalog/use-categories";

/** Element ids, in form order (the first invalid one gets focus). */
const FIELD_IDS: Record<CategoryField, string> = {
  name: "category-name",
  parentId: "category-parent",
  description: "category-description",
  isVisible: "category-visible",
  slug: "category-slug",
};

interface CategoryDrawerProps {
  /** Null to create a new category. */
  category: Category | null;
  /** Active top-level categories (possible parents). */
  topLevel: readonly Category[];
  onClose: () => void;
  onSaved: (category: Category) => void;
}

export function CategoryDrawer({ category, topLevel, onClose, onSaved }: CategoryDrawerProps) {
  const save = useSaveCategory();
  const active = useCategories(false);
  // The version the edit is based on. A background refresh must not move it, or a save would
  // silently overwrite someone else's change; it moves only when staff choose to load the latest.
  const [base, setBase] = useState(category);
  const [values, setValues] = useState(() => initialValues(category));
  const editing = base !== null;
  const form = useCatalogFormErrors(FIELD_IDS, "category", editing);
  const busy = save.isPending || save.isSuccess;

  const change = <F extends CategoryField>(field: F, value: CategoryFormValues[F]) => {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(field);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const clientErrors = validateCategory(values, editing);
    if (Object.keys(clientErrors).length > 0) {
      form.clearAll();
      form.showFieldErrors(clientErrors);
      return;
    }
    form.clearAll();
    if (base) {
      const input = toUpdateInput(values, base);
      if (!input) return onClose();
      save.mutate({ kind: "update", id: base.id, input }, { onSuccess: onSaved, onError: form.handleError });
    } else {
      save.mutate({ kind: "create", input: toCreateInput(values) }, { onSuccess: onSaved, onError: form.handleError });
    }
  };

  // Discards this form's changes and continues from what is saved now.
  const loadLatest = () => {
    const latest = active.data?.find((item) => item.id === base?.id);
    if (!latest) {
      form.showFormError("This category was archived or deleted. Close this panel to see the current list.");
      return;
    }
    setBase(latest);
    setValues(initialValues(latest));
    form.clearAll();
    save.reset();
  };

  const parentOptions = [
    { value: "", label: "None (top-level category)" },
    ...topLevel
      .filter((parent) => parent.id !== base?.id)
      .map((parent) => ({ value: parent.id, label: parent.isVisible ? parent.name : `${parent.name} (hidden)` })),
  ];

  return (
    <Drawer
      title={editing ? "Edit category" : "Add category"}
      onClose={onClose}
      dismissible={!busy && !isDirty(values, base)}
      closeDisabled={save.isPending}
    >
      <form noValidate onSubmit={submit} className={drawerFormClassName}>
        <div className={drawerBodyClassName}>
          <FormErrorAlert
            error={form.formError}
            conflict={form.conflict}
            onLoadLatest={loadLatest}
            loadingLatest={active.isFetching}
          />
          <CategoryFormFields
            values={values}
            errors={form.errors}
            onChange={change}
            parentOptions={parentOptions}
            parentLocked={(base?.childCount ?? 0) > 0}
            editing={editing}
            showAdvanced={form.showAdvanced}
            onToggleAdvanced={form.setShowAdvanced}
            slugSuggestion={form.slugSuggestion}
          />
        </div>
        <div className={drawerFooterClassName}>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" pending={busy} pendingLabel="Saving…">
            {editing ? "Save changes" : "Create category"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
