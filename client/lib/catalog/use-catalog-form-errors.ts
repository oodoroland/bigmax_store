"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { toDisplayError, type DisplayError } from "@/lib/api/error-message";
import { isApiError } from "@/lib/api/errors";

/**
 * Error state shared by the catalog create/edit drawers (categories, brands): field errors with
 * focus on the first one, a form-level alert, version conflicts and the server's free-slug
 * suggestion. `fieldIds` lists the form's element ids in form order.
 */
export function useCatalogFormErrors<F extends string>(fieldIds: Record<F, string>, entity: string, editing: boolean) {
  const fieldOrder = Object.keys(fieldIds) as F[];
  const [errors, setErrors] = useState<Partial<Record<F, string>>>({});
  const [formError, setFormError] = useState<DisplayError | null>(null);
  const [conflict, setConflict] = useState(false);
  const [slugSuggestion, setSlugSuggestion] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Rendered synchronously so the first invalid field (possibly inside the just-opened Advanced
  // section) exists and shows its error when it receives focus.
  const showFieldErrors = (fieldErrors: Partial<Record<F, string>>) => {
    flushSync(() => {
      setErrors(fieldErrors);
      if ((fieldErrors as Record<string, string | undefined>).slug) setShowAdvanced(true);
    });
    const first = fieldOrder.find((field) => fieldErrors[field]);
    if (first) document.getElementById(fieldIds[first])?.focus();
  };

  const clearFieldError = (field: F) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "slug") setSlugSuggestion(null);
  };

  /** Before a submit: client checks passed, nothing from the last attempt stays on screen. */
  const clearAll = () => {
    setErrors({});
    setFormError(null);
    setConflict(false);
  };

  const showFormError = (message: string) => {
    setConflict(false);
    setFormError({ message, requestId: null, fields: {} });
  };

  const handleError = (error: unknown) => {
    const versionConflict = `Someone else changed this ${entity} while you were editing. Load the latest version to continue; your changes here will be discarded.`;
    // A create that got no response may still have been saved: retrying blindly could duplicate it.
    const createUnconfirmed = `We couldn't confirm the save. Check your connection, then look for the ${entity} in the list before trying again.`;
    const overrides = editing
      ? { VERSION_CONFLICT: versionConflict }
      : { NETWORK_ERROR: createUnconfirmed, TIMEOUT: createUnconfirmed };
    const display = toDisplayError(error, overrides);
    const fieldErrors: Partial<Record<F, string>> = {};
    const otherIssues: string[] = [];
    for (const [path, message] of Object.entries(display.fields)) {
      if ((fieldOrder as string[]).includes(path)) fieldErrors[path as F] = message;
      else otherIssues.push(message);
    }
    showFieldErrors(fieldErrors);
    setSlugSuggestion(isApiError(error) ? (error.fieldIssues.find((issue) => issue.path === "slug")?.suggestion ?? null) : null);
    setConflict(isApiError(error) && error.code === "VERSION_CONFLICT");
    const onlyFieldErrors = Object.keys(fieldErrors).length > 0 && otherIssues.length === 0;
    setFormError(onlyFieldErrors ? null : { ...display, message: otherIssues[0] ?? display.message });
  };

  return {
    errors,
    formError,
    conflict,
    slugSuggestion,
    showAdvanced,
    setShowAdvanced,
    showFieldErrors,
    clearFieldError,
    clearAll,
    showFormError,
    handleError,
  };
}
