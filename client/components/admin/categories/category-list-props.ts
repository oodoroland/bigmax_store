import type { RowMenuItem } from "@/components/ui/row-menu";
import type { Category } from "@/lib/api/categories";
import type { CategoryNode } from "@/lib/catalog/category-tree";

/** Shared by the table (tablet/desktop) and the card list (phone), which render the same tree. */
export interface CategoryListProps {
  nodes: readonly CategoryNode[];
  isExpanded: (id: string) => boolean;
  onToggle: (id: string) => void;
  /** Active view: show "N subcategories" under a parent. */
  showChildCount: boolean;
  /** Opens the editor from a category's name; absent when editing isn't allowed. */
  onEdit?: (category: Category) => void;
  /** Row actions (archive, restore, delete); absent when the staff member can't change categories. */
  menuFor?: (category: Category) => RowMenuItem[];
}
