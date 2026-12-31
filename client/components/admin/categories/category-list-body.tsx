"use client";

import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ListSkeleton } from "@/components/admin/catalog/list-skeleton";
import { CategoryCards } from "@/components/admin/categories/category-cards";
import type { CategoryListProps } from "@/components/admin/categories/category-list-props";
import { CategoryTable } from "@/components/admin/categories/category-table";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import type { Category } from "@/lib/api/categories";
import { countCategories, filterCategoryTree, type CategoryNode } from "@/lib/catalog/category-tree";

interface CategoryListBodyProps extends Pick<CategoryListProps, "onEdit" | "menuFor"> {
  query: UseQueryResult<Category[]>;
  /** Null until the list has loaded. */
  nodes: readonly CategoryNode[] | null;
  view: "active" | "archived";
  search: string;
  expandedIds: ReadonlySet<string>;
  setExpandedIds: Dispatch<SetStateAction<ReadonlySet<string>>>;
  /** Offered in the empty active list (e.g. "Add category"). */
  emptyAction?: ReactNode;
}

/** The list area: loading, load error, empty and no-match states, or the tree (table or cards). */
export function CategoryListBody(props: CategoryListBodyProps) {
  const { query, nodes, view, search, expandedIds, setExpandedIds, emptyAction, onEdit, menuFor } = props;
  const searching = search.trim() !== "";
  const shown = useMemo(() => (nodes ? filterCategoryTree(nodes, search) : null), [nodes, search]);

  if (!nodes || !shown) {
    return query.isError ? (
      <LoadError error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
    ) : (
      <ListSkeleton label="Loading categories…" />
    );
  }
  if (nodes.length === 0) {
    return view === "active" ? (
      <EmptyState title="No categories yet" description="Categories you create appear here, with their subcategories." action={emptyAction} />
    ) : (
      <EmptyState title="No archived categories" description="Archived categories are hidden from the store and can be restored." />
    );
  }
  if (shown.length === 0) {
    return <EmptyState title="No matching categories" description={`Nothing matches “${search.trim()}”. Check the spelling or try a shorter search.`} />;
  }

  const parentIds = shown.filter((node) => node.children.length > 0).map((node) => node.category.id);
  const allExpanded = parentIds.length > 0 && parentIds.every((id) => expandedIds.has(id));
  const total = countCategories(shown);
  const listProps: CategoryListProps = {
    nodes: shown,
    isExpanded: (id) => searching || expandedIds.has(id),
    onToggle: (id) =>
      setExpandedIds((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    showChildCount: view === "active",
    onEdit,
    menuFor,
  };

  return (
    <>
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <p className="text-body-sm text-ink-muted" aria-live="polite">
          {total === 1 ? "1 category" : `${total} categories`}
          {searching ? " found" : ""}
        </p>
        {parentIds.length > 0 && !searching ? (
          <button
            type="button"
            onClick={() => setExpandedIds(allExpanded ? new Set() : new Set(parentIds))}
            className="min-h-11 rounded-lg px-3 text-control text-ink hover:bg-surface"
          >
            {allExpanded ? "Collapse all" : "Expand all"}
          </button>
        ) : null}
      </div>
      <div className="hidden md:block">
        <CategoryTable {...listProps} />
      </div>
      <div className="md:hidden">
        <CategoryCards {...listProps} />
      </div>
    </>
  );
}
