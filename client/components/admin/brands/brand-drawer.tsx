"use client";

import { useState, type FormEvent } from "react";
import { FormErrorAlert } from "@/components/admin/catalog/form-error-alert";
import { SlugSection } from "@/components/admin/catalog/slug-section";
import { Button } from "@/components/ui/button";
import { Drawer, drawerBodyClassName, drawerFooterClassName, drawerFormClassName } from "@/components/ui/drawer";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { Thumbnail } from "@/components/ui/thumbnail";
import type { Brand } from "@/lib/api/brands";
import {
  initialBrandValues,
  isBrandDirty,
  toCreateBrandInput,
  toUpdateBrandInput,
  validateBrand,
  type BrandField,
  type BrandFormValues,
} from "@/lib/catalog/brand-form";
import { useSaveBrand } from "@/lib/catalog/brand-mutations";
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH } from "@/lib/catalog/catalog-form";
import { useBrands } from "@/lib/catalog/use-brands";
import { useLoadLatest } from "@/lib/catalog/use-load-latest";
import { useCatalogFormErrors } from "@/lib/catalog/use-catalog-form-errors";

/** Element ids, in form order (the first invalid one gets focus). */
const FIELD_IDS: Record<BrandField, string> = {
  name: "brand-name",
  description: "brand-description",
  isVisible: "brand-visible",
  slug: "brand-slug",
};

interface BrandDrawerProps {
  /** Null to create a new brand. */
  brand: Brand | null;
  onClose: () => void;
  onSaved: (brand: Brand) => void;
}

export function BrandDrawer({ brand, onClose, onSaved }: BrandDrawerProps) {
  const save = useSaveBrand();
  const active = useBrands(false);
  // The version the edit is based on; it moves only when staff choose to load the latest.
  const [base, setBase] = useState(brand);
  const [values, setValues] = useState(() => initialBrandValues(brand));
  const editing = base !== null;
  const form = useCatalogFormErrors(FIELD_IDS, "brand", editing);
  const busy = save.isPending || save.isSuccess;

  const change = <F extends BrandField>(field: F, value: BrandFormValues[F]) => {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(field);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const clientErrors = validateBrand(values, editing);
    form.clearAll();
    if (Object.keys(clientErrors).length > 0) return form.showFieldErrors(clientErrors);
    if (base) {
      const input = toUpdateBrandInput(values, base);
      if (!input) return onClose();
      save.mutate({ kind: "update", id: base.id, input }, { onSuccess: onSaved, onError: form.handleError });
    } else {
      save.mutate({ kind: "create", input: toCreateBrandInput(values) }, { onSuccess: onSaved, onError: form.handleError });
    }
  };

  // Discards this form's changes and continues from what is saved now.
  const latest = useLoadLatest(active.refetch, base?.id, (fresh) => {
    if (!fresh) return form.showFormError("This brand was archived or deleted. Close this panel to see the current list.");
    setBase(fresh);
    setValues(initialBrandValues(fresh));
    form.clearAll();
    save.reset();
  });

  return (
    <Drawer
      title={editing ? "Edit brand" : "Add brand"}
      onClose={onClose}
      dismissible={!busy && !isBrandDirty(values, base)}
      closeDisabled={save.isPending}
    >
      <form noValidate onSubmit={submit} className={drawerFormClassName}>
        {/* Disabled while saving: a successful save closes the drawer, so later edits would be lost. */}
        <fieldset disabled={busy} className={drawerBodyClassName}>
          <FormErrorAlert
            error={form.formError}
            conflict={form.conflict}
            onLoadLatest={latest.load}
            loadingLatest={latest.loading}
            loadLatestFailed={latest.failed}
          />

          {/* Logo upload arrives with media storage (1.3). */}
          <div className="flex items-center gap-4">
            <Thumbnail className="size-16" />
            <div>
              <p className="text-label text-ink">Logo</p>
              <p className="text-small text-ink-muted">Logo upload is coming soon.</p>
            </div>
          </div>

          <TextField
            id="brand-name"
            name="name"
            label="Name"
            value={values.name}
            onChange={(event) => change("name", event.target.value)}
            error={form.errors.name}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="off"
            data-autofocus={editing ? undefined : true}
          />

          <TextareaField
            id="brand-description"
            name="description"
            label="Description (optional)"
            value={values.description}
            maxLength={DESCRIPTION_MAX_LENGTH}
            onChange={(event) => change("description", event.target.value)}
            error={form.errors.description}
            placeholder="A short line shoppers see on the brand page."
          />

          <SwitchField
            id="brand-visible"
            label="Show in store"
            description="Hidden brands stay off the store's brand list and filters."
            checked={values.isVisible}
            onChange={(checked) => change("isVisible", checked)}
          />

          <SlugSection
            id="brand-slug"
            entity="brand"
            value={values.slug}
            name={values.name}
            error={form.errors.slug}
            onChange={(slug) => change("slug", slug)}
            editing={editing}
            open={form.showAdvanced}
            onToggle={form.setShowAdvanced}
            suggestion={form.slugSuggestion}
          />
        </fieldset>
        <div className={drawerFooterClassName}>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" pending={busy} pendingLabel="Saving…">
            {editing ? "Save changes" : "Create brand"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
