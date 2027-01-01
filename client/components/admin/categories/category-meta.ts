/** Secondary line under a top-level row: where an orphaned subcategory belongs, or how many it has. */
export function categoryMeta(childCount: number, parentName: string | null): string | null {
  if (parentName) return `Subcategory of ${parentName}`;
  if (childCount === 0) return null;
  return childCount === 1 ? "1 subcategory" : `${childCount} subcategories`;
}
