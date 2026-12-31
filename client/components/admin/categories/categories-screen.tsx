"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import { ListSkeleton } from "@/components/admin/catalog/list-skeleton";
import { CategoryActionDialog } from "@/components/admin/categories/category-action-dialog";
import { CategoryDrawer } from "@/components/admin/categories/category-drawer";
import { CategoryListBody } from "@/components/admin/categories/category-list-body";
import { ArchiveIcon, PencilIcon, PlusIcon, RestoreIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { RowMenuItem } from "@/components/ui/row-menu";
import type { Category } from "@/lib/api/categories";
import { useStaffSession } from "@/lib/auth/use-staff-session";
import { toast } from "@/lib/toast";
import type { CategoryAction } from "@/lib/catalog/category-mutations";
import { buildCategoryTree, siblingLists } from "@/lib/catalog/category-tree";
import { useCategories } from "@/lib/catalog/use-categories";

// Reorder mode carries the drag-and-drop library: load it only when staff open it.
const CategoryReorder = dynamic(
  () => import("@/components/admin/categories/category-reorder").then((module) => module.CategoryReorder),
  { loading: () => <ListSkeleton label="Loading categories…" /> },
);

type View = "active" | "archived";

const VIEWS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
] as const;

/** Categories list (ADR-017): the whole tree from one request, searched and expanded in memory. */
export function CategoriesScreen() {
  const [view, setView] = useState<View>("active");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());
  /** Open editor: `category` null creates one. */
  const [editor, setEditor] = useState<{ category: Category | null } | null>(null);
  const [pendingAction, setPendingAction] = useState<{ action: CategoryAction; category: Category } | null>(null);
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

  const active = useCategories(false);
  // Archived view also uses the active list, to name the parent of an archived subcategory.
  const archived = useCategories(true, { enabled: view === "archived" });
  const query = view === "active" ? active : archived;

  const nodes = useMemo(() => {
    if (!query.data) return null;
    if (view === "active") return buildCategoryTree(query.data);
    const activeNames = new Map((active.data ?? []).map((category) => [category.id, category.name]));
    const byName = [...query.data].sort((a, b) => a.name.localeCompare(b.name));
    return buildCategoryTree(byName, activeNames);
  }, [view, query.data, active.data]);

  const expand = (id: string | null) => {
    if (id) setExpandedIds((current) => new Set(current).add(id));
  };
  const openEditor = (category: Category | null) => {
    setEditor({ category });
  };
  const openCreate = () => openEditor(null);
  const onSaved = (saved: Category) => {
    setEditor(null);
    setView("active");
    toast.success(editor?.category ? `Changes to “${saved.name}” saved.` : `“${saved.name}” created.`);
    expand(saved.parentId); // show where a new or moved subcategory now sits
  };
  const onActionDone = (action: CategoryAction, category: Category) => {
    setPendingAction(null);
    if (action === "archive") toast.success(`“${category.name}” archived. Find it under Archived.`);
    if (action === "delete") toast.success(`“${category.name}” deleted.`);
    if (action === "restore") {
      toast.success(`“${category.name}” restored.`);
      expand(category.parentId);
    }
  };
  const confirm = (action: CategoryAction, category: Category) => () => {
    setPendingAction({ action, category });
  };
  const menuFor = (category: Category): RowMenuItem[] => {
    const remove: RowMenuItem = { label: "Delete", icon: TrashIcon, tone: "danger", onSelect: confirm("delete", category) };
    if (category.archivedAt) return [{ label: "Restore", icon: RestoreIcon, onSelect: confirm("restore", category) }, remove];
    return [
      { label: "Edit", icon: PencilIcon, onSelect: () => openEditor(category) },
      { label: "Archive", icon: ArchiveIcon, onSelect: confirm("archive", category) },
      remove,
    ];
  };
  const canReorder = canWrite && view === "active" && siblingLists(active.data ?? []).length > 0;
  const finishReordering = () => {
    flushSync(() => setReordering(false));
    document.getElementById("category-reorder-start")?.focus();
  };
  const addButton = (
    <Button onClick={openCreate}>
      <PlusIcon className="size-5" />
      Add category
    </Button>
  );

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h1 text-ink">Categories</h1>
          <p className="mt-1 text-body-sm text-ink-muted">Organize your catalog and control which categories appear in your store.</p>
        </div>
        {canWrite && !reordering ? addButton : null}
      </div>

      {reordering ? (
        <div className="mt-6">
          <CategoryReorder categories={active.data ?? []} onDone={finishReordering} />
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
            <SearchField
              id="category-search"
              label="Search categories"
              placeholder="Search categories…"
              value={search}
              onChange={setSearch}
              className="md:max-w-sm md:flex-1"
            />
            <div className="flex gap-3 md:ml-auto">
              <SegmentedControl
                label="Show categories"
                options={VIEWS}
                value={view}
                onChange={setView}
                className="flex-1 md:flex-none"
              />
              {canReorder ? (
                <Button
                  id="category-reorder-start"
                  variant="secondary"
                  onClick={() => setReordering(true)}
                >
                  Reorder
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-5">
            <CategoryListBody
              query={query}
              nodes={nodes}
              view={view}
              search={search}
              expandedIds={expandedIds}
              setExpandedIds={setExpandedIds}
              emptyAction={canWrite ? addButton : undefined}
              // The server refuses edits to archived categories.
              onEdit={canWrite && view === "active" ? openEditor : undefined}
              menuFor={canWrite ? menuFor : undefined}
            />
          </div>
        </>
      )}

      {editor ? (
        <CategoryDrawer
          category={editor.category}
          topLevel={(active.data ?? []).filter((category) => category.parentId === null)}
          onClose={() => setEditor(null)}
          onSaved={onSaved}
        />
      ) : null}
      {pendingAction ? (
        <CategoryActionDialog
          action={pendingAction.action}
          category={pendingAction.category}
          onClose={() => setPendingAction(null)}
          onDone={onActionDone}
        />
      ) : null}
    </>
  );
}
