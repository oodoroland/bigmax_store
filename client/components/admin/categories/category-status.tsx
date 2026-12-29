import { Badge } from "@/components/ui/badge";
import type { Category } from "@/lib/api/categories";

/**
 * Storefront status of a category. A hidden parent hides its subcategories too (ADR-017 §2.1),
 * so a visible subcategory under a hidden parent says so instead of claiming "Visible".
 */
export function CategoryStatus({ category, parentHidden = false }: { category: Category; parentHidden?: boolean }) {
  if (category.archivedAt) return <Badge tone="warning">Archived</Badge>;
  if (!category.isVisible) return <Badge tone="neutral">Hidden</Badge>;
  if (parentHidden) return <Badge tone="neutral">Hidden by parent</Badge>;
  return <Badge tone="success">Visible</Badge>;
}

/** Secondary line under a top-level row: where an orphaned subcategory belongs, or how many it has. */
export function categoryMeta(childCount: number, parentName: string | null): string | null {
  if (parentName) return `Subcategory of ${parentName}`;
  if (childCount === 0) return null;
  return childCount === 1 ? "1 subcategory" : `${childCount} subcategories`;
}
