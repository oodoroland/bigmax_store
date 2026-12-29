import type { Category } from "@/lib/api/categories";

export interface CategoryNode {
  category: Category;
  children: Category[];
  /**
   * Set when this is a subcategory shown at the top because its parent is not in the list
   * (an archived subcategory whose parent is still active): the parent's name, for context.
   */
  parentName: string | null;
}

/**
 * Groups a flat list (as the API returns it) into the two-level tree, keeping the list's order.
 * `knownNames` resolves parents that are not in `items` (archived view: parent still active).
 */
export function buildCategoryTree(items: readonly Category[], knownNames: ReadonlyMap<string, string> = new Map()): CategoryNode[] {
  const ids = new Set(items.map((item) => item.id));
  const childrenOf = new Map<string, Category[]>();
  for (const item of items) {
    if (item.parentId && ids.has(item.parentId)) {
      const siblings = childrenOf.get(item.parentId) ?? [];
      siblings.push(item);
      childrenOf.set(item.parentId, siblings);
    }
  }
  return items
    .filter((item) => !item.parentId || !ids.has(item.parentId))
    .map((item) => ({
      category: item,
      children: childrenOf.get(item.id) ?? [],
      parentName: item.parentId ? (knownNames.get(item.parentId) ?? "another category") : null,
    }));
}

/** Lowercase without accents, so "cafe" finds "Café". */
function normalize(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/**
 * Keeps categories whose name or slug contains the query. A matching parent keeps all its
 * subcategories; otherwise a parent stays only to show its matching subcategories.
 */
export function filterCategoryTree(nodes: readonly CategoryNode[], query: string): CategoryNode[] {
  const needle = normalize(query);
  if (!needle) return [...nodes];
  const matches = (category: Category) => normalize(category.name).includes(needle) || category.slug.includes(needle);
  const result: CategoryNode[] = [];
  for (const node of nodes) {
    if (matches(node.category)) {
      result.push(node);
      continue;
    }
    const children = node.children.filter(matches);
    if (children.length > 0) result.push({ ...node, children });
  }
  return result;
}

export function countCategories(nodes: readonly CategoryNode[]): number {
  return nodes.reduce((total, node) => total + 1 + node.children.length, 0);
}

export interface SiblingList {
  key: string;
  parentId: string | null;
  label: string;
  items: Category[];
}

/** Lists that can be reordered: the top level and each parent's subcategories, when 2 or more. */
export function siblingLists(categories: readonly Category[]): SiblingList[] {
  const childrenOf = new Map<string, Category[]>();
  for (const category of categories) {
    if (category.parentId) childrenOf.set(category.parentId, [...(childrenOf.get(category.parentId) ?? []), category]);
  }
  const top = categories.filter((category) => category.parentId === null);
  const lists: SiblingList[] = [{ key: "top", parentId: null, label: "Top-level categories", items: top }];
  for (const parent of top) {
    const items = childrenOf.get(parent.id) ?? [];
    lists.push({ key: parent.id, parentId: parent.id, label: `Subcategories of ${parent.name}`, items });
  }
  return lists.filter((list) => list.items.length >= 2);
}
