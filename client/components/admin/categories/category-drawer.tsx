"use client";

import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { CategoryFormFields } from "@/components/admin/categories/category-form-fields";
import { Button } from "@/components/ui/button";
import { Drawer, drawerBodyClassName, drawerFooterClassName, drawerFormClassName } from "@/components/ui/drawer";
import { FormAlert } from "@/components/ui/form-alert";
import type { Category } from "@/lib/api/categories";
import { toDisplayError, type DisplayError } from "@/lib/api/error-message";
import { isApiError } from "@/lib/api/errors";
import {
  initialValues,
  isDirty,
  toCreateInput,
  toUpdateInput,
  validateCategory,
  type CategoryField,
  type CategoryFormErrors,
  type CategoryFormValues,
} from "@/lib/catalog/category-form";
import { useSaveCategory } from "@/lib/catalog/category-mutations";
import { useCategories } from "@/lib/catalog/use-categories";

/** Element ids, in form order (the first invalid one gets focus). */
const FIELD_IDS: Record<CategoryField, string> = {
  name: "category-name",
  parentId: "category-parent",
  description: "category-description",
  isVisible: "category-visible",
  slug: "category-slug",
};
const FIELD_ORDER = Object.keys(FIELD_IDS) as CategoryField[];

const VERSION_CONFLICT =
  "Someone else changed this category while you were editing. Load the latest version to continue; your changes here will be discarded.";

/** A create that got no response may still have been saved: retrying blindly could duplicate it. */
const CREATE_UNCONFIRMED =
  "We couldn't confirm the save. Check your connection, then look for the category in the list before trying again.";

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
  const [errors, setErrors] = useState<CategoryFormErrors>({});
  const [formError, setFormError] = useState<DisplayError | null>(null);
  const [conflict, setConflict] = useState(false);
  const [slugSuggestion, setSlugSuggestion] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const editing = base !== null;
  const busy = save.isPending || save.isSuccess;

  // Rendered synchronously so the first invalid field (possibly inside the just-opened Advanced
  // section) exists and shows its error when it receives focus.
  const showFieldErrors = (fieldErrors: CategoryFormErrors) => {
    flushSync(() => {
      setErrors(fieldErrors);
      if (fieldErrors.slug) setShowAdvanced(true);
    });
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  };

  const change = <F extends CategoryField>(field: F, value: CategoryFormValues[F]) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "slug") setSlugSuggestion(null);
  };

  const handleError = (error: unknown) => {
    const overrides = editing
      ? { VERSION_CONFLICT }
      : { NETWORK_ERROR: CREATE_UNCONFIRMED, TIMEOUT: CREATE_UNCONFIRMED };
    const display = toDisplayError(error, overrides);
    const fieldErrors: CategoryFormErrors = {};
    const otherIssues: string[] = [];
    for (const [path, message] of Object.entries(display.fields)) {
      if (FIELD_ORDER.includes(path as CategoryField)) fieldErrors[path as CategoryField] = message;
      else otherIssues.push(message);
    }
    showFieldErrors(fieldErrors);
    setSlugSuggestion(isApiError(error) ? (error.fieldIssues.find((issue) => issue.path === "slug")?.suggestion ?? null) : null);
    setConflict(isApiError(error) && error.code === "VERSION_CONFLICT");
    const onlyFieldErrors = Object.keys(fieldErrors).length > 0 && otherIssues.length === 0;
    setFormError(onlyFieldErrors ? null : { ...display, message: otherIssues[0] ?? display.message });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const clientErrors = validateCategory(values, editing);
    if (Object.keys(clientErrors).length > 0) {
      setFormError(null);
      showFieldErrors(clientErrors);
      return;
    }
    setErrors({});
    setFormError(null);
    setConflict(false);
    if (base) {
      const input = toUpdateInput(values, base);
      if (!input) return onClose();
      save.mutate({ kind: "update", id: base.id, input }, { onSuccess: onSaved, onError: handleError });
    } else {
      save.mutate({ kind: "create", input: toCreateInput(values) }, { onSuccess: onSaved, onError: handleError });
    }
  };

  // Discards this form's changes and continues from what is saved now.
  const loadLatest = () => {
    const latest = active.data?.find((item) => item.id === base?.id);
    if (!latest) {
      setConflict(false);
      setFormError({ message: "This category was archived or deleted. Close this panel to see the current list.", requestId: null, fields: {} });
      return;
    }
    setBase(latest);
    setValues(initialValues(latest));
    setErrors({});
    setFormError(null);
    setConflict(false);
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
          {formError ? (
            <div className="space-y-2">
              <FormAlert message={formError.message} requestId={formError.requestId} />
              {conflict ? (
                <Button variant="secondary" onClick={loadLatest} pending={active.isFetching} pendingLabel="Loading latest…">
                  Load latest version
                </Button>
              ) : null}
            </div>
          ) : null}
          <CategoryFormFields
            values={values}
            errors={errors}
            onChange={change}
            parentOptions={parentOptions}
            parentLocked={(base?.childCount ?? 0) > 0}
            editing={editing}
            showAdvanced={showAdvanced}
            onToggleAdvanced={setShowAdvanced}
            slugSuggestion={slugSuggestion}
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
