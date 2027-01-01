"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import { BrandActionDialog } from "@/components/admin/brands/brand-action-dialog";
import { BrandDrawer } from "@/components/admin/brands/brand-drawer";
import { BrandCards, BrandTable, type BrandListProps } from "@/components/admin/brands/brand-list";
import { ListSkeleton } from "@/components/admin/catalog/list-skeleton";
import { ArchiveIcon, PencilIcon, PlusIcon, RestoreIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { SearchField } from "@/components/ui/search-field";
import type { RowMenuItem } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { Brand } from "@/lib/api/brands";
import { useStaffSession } from "@/lib/auth/use-staff-session";
import type { BrandAction } from "@/lib/catalog/brand-mutations";
import { toast } from "@/lib/toast";
import { matchesNameOrSlug, normalizeSearch } from "@/lib/catalog/search";
import { useBrands } from "@/lib/catalog/use-brands";

// Reorder mode carries the drag-and-drop library: load it only when staff open it.
const BrandReorder = dynamic(() => import("@/components/admin/brands/brand-reorder").then((module) => module.BrandReorder), {
  loading: () => <ListSkeleton label="Loading brands…" />,
});

type View = "active" | "archived";

const VIEWS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
] as const;

/** Brands list (ADR-017 §2.3): every brand from one request, searched in memory. */
export function BrandsScreen() {
  const [view, setView] = useState<View>("active");
  const [search, setSearch] = useState("");
  /** Open editor: `brand` null creates one. */
  const [editor, setEditor] = useState<{ brand: Brand | null } | null>(null);
  const [pendingAction, setPendingAction] = useState<{ action: BrandAction; brand: Brand } | null>(null);
  const [reordering, setReordering] = useState(false);
  // Visibility only: the API checks catalog.write on every change.
  const canWrite = useStaffSession().data?.user.permissions.includes("catalog.write") ?? false;

  // React Activity keeps this page mounted when staff navigate away: don't return to an open editor.
  useLayoutEffect(
    () => () => {
      setEditor(null);
      setPendingAction(null);
      setReordering(false);
    },
    [],
  );

  const query = useBrands(view === "archived");
  const shown = useMemo(() => {
    if (!query.data) return null;
    const needle = normalizeSearch(search);
    // Active brands keep their display order; archived ones are easier to find by name.
    const base = view === "active" ? query.data : [...query.data].sort((a, b) => a.name.localeCompare(b.name));
    return needle ? base.filter((brand) => matchesNameOrSlug(brand, needle)) : base;
  }, [query.data, search, view]);

  const onSaved = (saved: Brand) => {
    setEditor(null);
    setView("active");
    toast.success(editor?.brand ? `Changes to “${saved.name}” saved.` : `“${saved.name}” created.`);
  };
  const onActionDone = (action: BrandAction, brand: Brand) => {
    setPendingAction(null);
    if (action === "archive") toast.success(`“${brand.name}” archived. Find it under Archived.`);
    if (action === "restore") toast.success(`“${brand.name}” restored.`);
    if (action === "delete") toast.success(`“${brand.name}” deleted.`);
  };
  const openEditor = (brand: Brand) => setEditor({ brand });
  const confirm = (action: BrandAction, brand: Brand) => () => setPendingAction({ action, brand });
  const menuFor = (brand: Brand): RowMenuItem[] => {
    const remove: RowMenuItem = { label: "Delete", icon: TrashIcon, tone: "danger", onSelect: confirm("delete", brand) };
    if (brand.archivedAt) return [{ label: "Restore", icon: RestoreIcon, onSelect: confirm("restore", brand) }, remove];
    return [
      { label: "Edit", icon: PencilIcon, onSelect: () => openEditor(brand) },
      { label: "Archive", icon: ArchiveIcon, onSelect: confirm("archive", brand) },
      remove,
    ];
  };
  const listProps: BrandListProps = {
    brands: shown ?? [],
    // The server refuses edits to archived brands.
    onEdit: canWrite && view === "active" ? openEditor : undefined,
    menuFor: canWrite ? menuFor : undefined,
  };
  const canReorder = canWrite && view === "active" && (query.data?.length ?? 0) > 1;
  const finishReordering = () => {
    flushSync(() => setReordering(false));
    document.getElementById("brand-reorder-start")?.focus();
  };
  const addButton = (
    <Button onClick={() => setEditor({ brand: null })}>
      <PlusIcon className="size-5" />
      Add brand
    </Button>
  );

  let body;
  if (!query.data || !shown) {
    body = query.isError ? (
      <LoadError error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
    ) : (
      <ListSkeleton label="Loading brands…" />
    );
  } else if (query.data.length === 0) {
    body =
      view === "active" ? (
        <EmptyState
          title="No brands yet"
          description="Brands you add appear here, in the order the store shows them."
          action={canWrite ? addButton : undefined}
        />
      ) : (
        <EmptyState title="No archived brands" description="Archived brands are hidden from the store and can be restored." />
      );
  } else if (shown.length === 0) {
    body = <EmptyState title="No matching brands" description={`Nothing matches “${search.trim()}”. Check the spelling or try a shorter search.`} />;
  } else {
    body = (
      <>
        <p className="mb-3 flex min-h-11 items-center text-body-sm text-ink-muted" aria-live="polite">
          {shown.length === 1 ? "1 brand" : `${shown.length} brands`}
          {search.trim() ? " found" : ""}
        </p>
        <div className="hidden md:block">
          <BrandTable {...listProps} />
        </div>
        <div className="md:hidden">
          <BrandCards {...listProps} />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h1 text-ink">Brands</h1>
          <p className="mt-1 text-body-sm text-ink-muted">Manage the brands you sell and whether they appear in your store.</p>
        </div>
        {canWrite && !reordering ? addButton : null}
      </div>

      {reordering ? (
        <div className="mt-6">
          <BrandReorder brands={query.data ?? []} onDone={finishReordering} />
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
            <SearchField
              id="brand-search"
              label="Search brands"
              placeholder="Search brands…"
              value={search}
              onChange={setSearch}
              className="md:max-w-sm md:flex-1"
            />
            <div className="flex gap-3 md:ml-auto">
              <SegmentedControl label="Show brands" options={VIEWS} value={view} onChange={setView} className="flex-1 md:flex-none" />
              {canReorder ? (
                <Button id="brand-reorder-start" variant="secondary" onClick={() => setReordering(true)}>
                  Reorder
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-5">{body}</div>
        </>
      )}

      {editor ? <BrandDrawer brand={editor.brand} onClose={() => setEditor(null)} onSaved={onSaved} /> : null}
      {pendingAction ? (
        <BrandActionDialog
          action={pendingAction.action}
          brand={pendingAction.brand}
          onClose={() => setPendingAction(null)}
          onDone={onActionDone}
        />
      ) : null}
    </>
  );
}
